-- Preserve existing parent-child rows. Invalid legacy links are unlinked rather than deleted.
-- Rollback: drop trigger/function, restore ON DELETE SET NULL, drop CHECK issues_parent_not_self.
-- Sprint inheritance for existing children is applied after constraints so descendants follow parents.

UPDATE "issues"
SET "parent_id" = NULL
WHERE "parent_id" = "id";
--> statement-breakpoint
UPDATE "issues" AS child
SET "parent_id" = NULL
FROM "issues" AS parent
WHERE child."parent_id" = parent."id"
  AND child."project_id" <> parent."project_id";
--> statement-breakpoint
ALTER TABLE "issues" DROP CONSTRAINT "issues_parent_id_issues_id_fk";
--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_parent_id_issues_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."issues"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "issues" ADD CONSTRAINT "issues_parent_not_self" CHECK ("issues"."parent_id" is null or "issues"."parent_id" <> "issues"."id");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION issues_enforce_parent_integrity()
RETURNS trigger AS $$
DECLARE
  ancestor uuid;
  steps integer := 0;
BEGIN
  IF NEW.parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.parent_id = NEW.id THEN
    RAISE EXCEPTION 'An issue cannot be its own parent.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM issues parent
    WHERE parent.id = NEW.parent_id
      AND parent.project_id = NEW.project_id
  ) THEN
    RAISE EXCEPTION 'Parent issue must belong to the same project.';
  END IF;

  ancestor := NEW.parent_id;
  WHILE ancestor IS NOT NULL LOOP
    IF ancestor = NEW.id THEN
      RAISE EXCEPTION 'That parent would create a circular hierarchy.';
    END IF;
    steps := steps + 1;
    IF steps > 256 THEN
      RAISE EXCEPTION 'Issue hierarchy walk exceeded the safe limit.';
    END IF;
    SELECT parent_id INTO ancestor FROM issues WHERE id = ancestor;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS issues_parent_integrity ON "issues";
--> statement-breakpoint
CREATE TRIGGER issues_parent_integrity
BEFORE INSERT OR UPDATE OF parent_id, project_id ON "issues"
FOR EACH ROW
EXECUTE FUNCTION issues_enforce_parent_integrity();
--> statement-breakpoint
WITH RECURSIVE inherited AS (
  SELECT id, parent_id, sprint_id AS inherited_sprint_id
  FROM issues
  WHERE parent_id IS NULL
  UNION ALL
  SELECT child.id, child.parent_id, inherited.inherited_sprint_id
  FROM issues child
  INNER JOIN inherited ON child.parent_id = inherited.id
)
UPDATE issues
SET sprint_id = inherited.inherited_sprint_id,
    updated_at = NOW()
FROM inherited
WHERE issues.id = inherited.id
  AND issues.parent_id IS NOT NULL
  AND issues.sprint_id IS DISTINCT FROM inherited.inherited_sprint_id;

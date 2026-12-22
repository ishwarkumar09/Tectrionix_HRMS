ALTER TABLE "payslips" ADD COLUMN "gross_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payslips" ADD COLUMN "deduction_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payslips" ADD COLUMN "reimbursement_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payslips" ADD COLUMN "net_amount" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "payslips" ADD COLUMN "lop_days" numeric(6, 2);--> statement-breakpoint
UPDATE "payslips" AS p
SET
	"gross_amount" = i."gross_amount",
	"deduction_amount" = i."deduction_amount",
	"reimbursement_amount" = i."reimbursement_amount",
	"net_amount" = i."net_amount",
	"lop_days" = i."lop_days"
FROM "payroll_items" AS i
WHERE p."item_id" = i."id";--> statement-breakpoint
UPDATE "payslips"
SET
	"gross_amount" = COALESCE("gross_amount", 0),
	"deduction_amount" = COALESCE("deduction_amount", 0),
	"reimbursement_amount" = COALESCE("reimbursement_amount", 0),
	"net_amount" = COALESCE("net_amount", 0),
	"lop_days" = COALESCE("lop_days", 0);--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "gross_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "deduction_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "reimbursement_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "net_amount" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "lop_days" SET DEFAULT '0.00';--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "lop_days" SET NOT NULL;--> statement-breakpoint
CREATE TABLE "payslip_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"payslip_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"amount" numeric(14, 2) NOT NULL,
	"sort_order" integer DEFAULT 1 NOT NULL
);--> statement-breakpoint
ALTER TABLE "payslip_lines" ADD CONSTRAINT "payslip_lines_payslip_id_payslips_id_fk" FOREIGN KEY ("payslip_id") REFERENCES "public"."payslips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payslip_lines_payslip_id_idx" ON "payslip_lines" USING btree ("payslip_id");--> statement-breakpoint
INSERT INTO "payslip_lines" ("payslip_id", "code", "name", "kind", "amount", "sort_order")
SELECT p."id", l."code", l."name", l."kind", l."amount", l."sort_order"
FROM "payslips" AS p
INNER JOIN "payroll_item_lines" AS l ON l."item_id" = p."item_id";--> statement-breakpoint
ALTER TABLE "payslips" DROP CONSTRAINT "payslips_item_id_payroll_items_id_fk";--> statement-breakpoint
ALTER TABLE "payslips" ALTER COLUMN "item_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "payslips" ADD CONSTRAINT "payslips_item_id_payroll_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."payroll_items"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
DROP INDEX "payslips_period_employee_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX "payslips_period_employee_issued_uidx" ON "payslips" USING btree ("period_id","employee_id") WHERE "status" = 'ISSUED';--> statement-breakpoint
CREATE INDEX "payslips_period_id_idx" ON "payslips" USING btree ("period_id");

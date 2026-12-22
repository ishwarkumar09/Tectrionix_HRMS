import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import {
  SurveyQuestionForm,
  SurveyRespondForm,
  SurveyStatusActions,
} from "@/components/experience/experience-forms";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getEmployeeByUserId } from "@/db/queries/employees";
import {
  getSurvey,
  getSurveyCompletion,
  listSurveyQuestions,
  surveyReport,
} from "@/db/queries/experience";
import {
  canShowAnonymousBreakdown,
  enpsScore,
  experienceStatusLabel,
} from "@/lib/experience-constants";
import { hasPermission } from "@/lib/permission-check";
import { requirePageAccess } from "@/lib/page-access";

async function SurveyDetailContent({ params }: { params: Promise<{ id: string }> }) {
  const access = await requirePageAccess([
    "engagement.manage",
    "engagement.respond",
    "engagement.read_self",
  ]);
  const { id } = await params;
  if (!access.allowed) {
    return (
      <section className="space-y-6">
        <PageHeader title="Access denied" />
        <EmptyState title="Permission required" description="You cannot open this survey." />
      </section>
    );
  }
  const survey = await getSurvey(id);
  if (!survey) {
    return (
      <section className="space-y-6">
        <PageHeader title="Survey not found" />
        <EmptyState title="No survey" description="This survey does not exist." />
      </section>
    );
  }
  const manage = hasPermission(access.user, "engagement.manage");
  if (!manage && survey.status !== "OPEN") {
    return (
      <section className="space-y-6">
        <PageHeader title="Survey unavailable" />
        <EmptyState title="Survey closed" description="This survey is not open for responses." />
      </section>
    );
  }
  const questions = await listSurveyQuestions(survey.id);
  const employee = await getEmployeeByUserId(access.user.id);
  const completion = employee ? await getSurveyCompletion(survey.id, employee.id) : null;
  const report = manage ? await surveyReport(survey.id) : null;
  const showBreakdown = report
    ? canShowAnonymousBreakdown(report.responses.length, survey.isAnonymous)
    : false;
  const enpsAnswers = report
    ? report.answers
        .filter((answer) =>
          report.questions.some((question) => question.id === answer.questionId && question.kind === "ENPS"),
        )
        .map((answer) => answer.rating)
        .filter((value): value is number => value !== null)
    : [];

  return (
    <section className="space-y-6">
      <PageHeader
        eyebrow="Employee Experience"
        title={survey.title}
        description={survey.description ?? "Employee survey"}
        actions={manage ? <SurveyStatusActions surveyId={survey.id} status={survey.status} /> : null}
      />
      <div className="flex flex-wrap gap-2">
        <Badge>{experienceStatusLabel(survey.kind)}</Badge>
        <Badge>{experienceStatusLabel(survey.status)}</Badge>
        <Badge>{survey.isAnonymous ? "Anonymous" : "Identified"}</Badge>
      </div>
      {manage && survey.status === "DRAFT" ? <SurveyQuestionForm surveyId={survey.id} /> : null}
      <article className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-medium">Questions</h2>
        {questions.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No questions yet.</p>
        ) : (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {questions.map((question) => (
              <li key={question.id}>
                {question.prompt} · {experienceStatusLabel(question.kind)}
              </li>
            ))}
          </ol>
        )}
      </article>
      {!manage && survey.status === "OPEN" && !completion && questions.length > 0 ? (
        <SurveyRespondForm surveyId={survey.id} questions={questions} />
      ) : null}
      {completion ? (
        <EmptyState title="Already submitted" description="Your response is recorded. Thank you." />
      ) : null}
      {report ? (
        <article className="space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-medium">Results</h2>
          <p className="text-sm text-muted-foreground">
            {report.responses.length}{" "}
            {report.responses.length === 1 ? "response" : "responses"}
            {survey.isAnonymous ? " · identities hidden" : ""}
          </p>
          {survey.kind === "ENPS" && showBreakdown ? (
            <p className="text-sm">eNPS {enpsScore(enpsAnswers) ?? "—"}</p>
          ) : null}
          {!showBreakdown ? (
            <p className="text-sm text-muted-foreground">
              Anonymous breakdowns stay hidden until at least 3 responses are collected.
            </p>
          ) : (
            <ul className="space-y-2 text-sm">
              {report.questions.map((question) => {
                const answers = report.answers.filter((answer) => answer.questionId === question.id);
                const ratings = answers
                  .map((answer) => answer.rating)
                  .filter((value): value is number => value !== null);
                const average =
                  ratings.length === 0
                    ? null
                    : (ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1);
                return (
                  <li key={question.id}>
                    {question.prompt}
                    {average ? ` · average ${average}` : ""}
                    {question.kind === "TEXT" || question.kind === "SINGLE"
                      ? ` · ${answers.filter((answer) => answer.textValue).length} written answers`
                      : ""}
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      ) : null}
    </section>
  );
}

export default function SurveyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SurveyDetailContent params={params} />
    </Suspense>
  );
}

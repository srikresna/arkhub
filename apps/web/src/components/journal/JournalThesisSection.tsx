import type { Locale } from "@phark/shared"
import { Card, CardHeader, Field, Textarea } from "../ui/Primitives"

export interface JournalThesisLabels {
  readonly biasLabel: string
  readonly biasPlaceholder: string
  readonly narrativeLabel: string
  readonly narrativePlaceholder: string
  readonly confluenceLabel: string
  readonly confluencePlaceholder: string
  readonly executionPsychologyLabel: string
  readonly executionPsychologyPlaceholder: string
  readonly postExecutionNotesLabel: string
  readonly postExecutionNotesPlaceholder: string
}

export interface JournalThesisSectionProps {
  readonly locale: Locale
  readonly labels: JournalThesisLabels
  readonly bias: string
  readonly narrative: string
  readonly confluence: string
  readonly executionPsychology: string
  readonly postExecutionNotes: string
  readonly onChangeBias: (val: string) => void
  readonly onChangeNarrative: (val: string) => void
  readonly onChangeConfluence: (val: string) => void
  readonly onChangeExecutionPsychology: (val: string) => void
  readonly onChangePostExecutionNotes: (val: string) => void
}

export function JournalThesisSection({
  locale,
  labels,
  bias,
  narrative,
  confluence,
  executionPsychology,
  postExecutionNotes,
  onChangeBias,
  onChangeNarrative,
  onChangeConfluence,
  onChangeExecutionPsychology,
  onChangePostExecutionNotes
}: JournalThesisSectionProps) {
  return (
    <Card magic>
      <CardHeader
        eyebrow="03 · SETUP THESIS"
        title={
          locale === "id"
            ? "Struktur Setup & Psikologi Eksekusi"
            : "Setup Breakdown & Execution Psychology"
        }
        description={
          locale === "id"
            ? "Tulis logika trade secara runtut agar mudah dievaluasi sendiri maupun bersama mentor."
            : "Document your thesis cleanly across all five stages for honest review."
        }
      />

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <Field label={labels.biasLabel} htmlFor="setup-bias" meta="01">
          <Textarea
            id="setup-bias"
            placeholder={labels.biasPlaceholder}
            value={bias}
            onChange={(e) => onChangeBias(e.target.value)}
          />
        </Field>

        <Field label={labels.narrativeLabel} htmlFor="setup-narrative" meta="02">
          <Textarea
            id="setup-narrative"
            placeholder={labels.narrativePlaceholder}
            value={narrative}
            onChange={(e) => onChangeNarrative(e.target.value)}
          />
        </Field>

        <Field label={labels.confluenceLabel} htmlFor="setup-confluence" meta="03">
          <Textarea
            id="setup-confluence"
            placeholder={labels.confluencePlaceholder}
            value={confluence}
            onChange={(e) => onChangeConfluence(e.target.value)}
          />
        </Field>

        <Field label={labels.executionPsychologyLabel} htmlFor="setup-psychology" meta="04">
          <Textarea
            id="setup-psychology"
            placeholder={labels.executionPsychologyPlaceholder}
            value={executionPsychology}
            onChange={(e) => onChangeExecutionPsychology(e.target.value)}
          />
        </Field>

        <div className="md:col-span-2">
          <Field label={labels.postExecutionNotesLabel} htmlFor="setup-post-notes" meta="05">
            <Textarea
              id="setup-post-notes"
              placeholder={labels.postExecutionNotesPlaceholder}
              value={postExecutionNotes}
              onChange={(e) => onChangePostExecutionNotes(e.target.value)}
              className="min-h-[112px]"
            />
          </Field>
        </div>
      </div>
    </Card>
  )
}

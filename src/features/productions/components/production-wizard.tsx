'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { useForm, useWatch, type FieldErrors, type Resolver } from 'react-hook-form';
import { PickList } from '@/components/ui/pick-list';
import { SelectField } from '@/components/ui/select-field';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/features/auth/components/form-error';
import { useValidationMessage } from '@/features/auth/components/use-action-form';
import type { FormErrorKey } from '@/features/auth/result';
import { Link, useRouter } from '@/i18n/navigation';
import { checkProductionNameAction, createProductionAction } from '../actions';
import { PRODUCTION_STATUSES, WIZARD_STEPS, type WizardStep } from '../config';
import type { PickOption } from '../queries';
import {
  EMPTY_PRODUCTION,
  draftSchema,
  schemaForStep,
  type ProductionDraft,
  type ProductionInput,
} from '../schemas';

export const DRAFT_STORAGE_KEY = 'callboard.draft.production.v1';
const SAVE_DELAY_MS = 400;

interface ProductionWizardProps {
  locations: readonly PickOption[];
  crew: readonly PickOption[];
  equipment: readonly PickOption[];
}

const FIELD_STEP: Record<keyof ProductionInput, WizardStep> = {
  name: 'basics',
  description: 'basics',
  status: 'basics',
  startsOn: 'dates',
  endsOn: 'dates',
  locationIds: 'locations',
  crewIds: 'crew',
  equipmentIds: 'equipment',
};

function isEmpty(values: ProductionInput): boolean {
  return JSON.stringify(values) === JSON.stringify(EMPTY_PRODUCTION);
}

function readRawDraft(): string | null {
  try {
    return window.localStorage.getItem(DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseDraft(raw: string | null): ProductionDraft | null {
  if (raw === null) return null;
  try {
    const parsed = draftSchema.safeParse(JSON.parse(raw));
    return parsed.success && !isEmpty(parsed.data.values) ? parsed.data : null;
  } catch {
    return null;
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Without storage the wizard still works; it just cannot keep a draft.
  }
}

function WizardBody({
  locations,
  crew,
  equipment,
  draft,
}: ProductionWizardProps & { draft: ProductionDraft | null }) {
  const t = useTranslations('Productions');
  const wizard = useTranslations('Productions.wizard');
  const statuses = useTranslations('Productions.statuses');
  const router = useRouter();
  const message = useValidationMessage();

  const [step, setStep] = useState<WizardStep>(draft?.step ?? 'basics');
  const [restored, setRestored] = useState(draft !== null);
  const [checking, setChecking] = useState(false);
  const [formError, setFormError] = useState<FormErrorKey | null>(null);
  const [isPending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // Only the fields on the current step are checked, so someone can move on without finishing later steps.
  const resolveForStep: Resolver<ProductionInput> = (values) => {
    const result = schemaForStep(step).safeParse(values);
    if (result.success) return { values, errors: {} };
    const errors: Record<string, { type: string; message: string }> = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0];
      if (typeof field === 'string' && !(field in errors)) {
        errors[field] = { type: 'validation', message: issue.message };
      }
    }
    return { values: {}, errors: errors as FieldErrors<ProductionInput> };
  };

  const form = useForm<ProductionInput>({
    resolver: resolveForStep,
    defaultValues: draft?.values ?? EMPTY_PRODUCTION,
  });
  const {
    register,
    trigger,
    reset,
    getValues,
    setValue,
    setError,
    clearErrors,
    control,
    formState,
  } = form;
  const { errors } = formState;
  const values = useWatch({ control }) as ProductionInput;

  // The draft follows the person's work, a moment after they stop typing.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (isEmpty(getValues())) window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        else
          window.localStorage.setItem(
            DRAFT_STORAGE_KEY,
            JSON.stringify({ step, values: getValues() }),
          );
      } catch {
        // Storage can be full or blocked; the wizard keeps working without a draft.
      }
    }, SAVE_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [values, step, getValues]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    heading.current?.focus();
  }, [step]);

  const index = WIZARD_STEPS.indexOf(step);
  const isLast = index === WIZARD_STEPS.length - 1;

  async function next() {
    const valid = await trigger(undefined, { shouldFocus: true });
    if (!valid) return;
    const target = WIZARD_STEPS[index + 1];
    if (target) setStep(target);
  }

  function back() {
    const target = WIZARD_STEPS[index - 1];
    if (target) setStep(target);
  }

  async function checkName() {
    const name = getValues('name').trim();
    if (name === '') return;
    setChecking(true);
    const free = await checkProductionNameAction(name, null);
    setChecking(false);
    if (!free) setError('name', { type: 'server', message: 'name.taken' });
    else clearErrors('name');
  }

  function startOver() {
    clearDraft();
    reset(EMPTY_PRODUCTION);
    setStep('basics');
    setRestored(false);
    setFormError(null);
  }

  function create() {
    setFormError(null);
    startTransition(async () => {
      const result = await createProductionAction(getValues());
      if (result.status === 'created') {
        clearDraft();
        router.push(`/productions?created=${encodeURIComponent(getValues('name'))}`);
        return;
      }
      if (result.status !== 'error') return;
      if (result.formError) setFormError(result.formError);

      let firstStep: WizardStep | null = null;
      for (const [field, key] of Object.entries(result.fieldErrors ?? {})) {
        if (key === undefined || !(field in FIELD_STEP)) continue;
        setError(field as keyof ProductionInput, { type: 'server', message: key });
        const owner = FIELD_STEP[field as keyof ProductionInput];
        if (firstStep === null || WIZARD_STEPS.indexOf(owner) < WIZARD_STEPS.indexOf(firstStep)) {
          firstStep = owner;
        }
      }
      if (firstStep) setStep(firstStep);
    });
  }

  const names = (options: readonly PickOption[], ids: readonly string[]) =>
    options.filter((option) => ids.includes(option.id)).map((option) => option.label);

  const summary = (label: string, labels: string[]) => (
    <div className="flex flex-col gap-1">
      <dt className="text-sm text-ink-subtle">{label}</dt>
      <dd>
        {labels.length === 0 ? (
          <span className="text-ink-muted">{wizard('none')}</span>
        ) : (
          labels.join(', ')
        )}
      </dd>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      <nav aria-label={wizard('stepsLabel')}>
        <ol className="flex flex-wrap gap-2">
          {WIZARD_STEPS.map((name, position) => {
            const state =
              position < index ? 'complete' : position === index ? 'current' : 'upcoming';
            return (
              <li key={name}>
                <button
                  type="button"
                  disabled={position > index}
                  aria-current={state === 'current' ? 'step' : undefined}
                  onClick={() => {
                    setStep(name);
                  }}
                  className={`chip min-h-11 ${
                    state === 'current'
                      ? 'chip-yes font-semibold'
                      : state === 'complete'
                        ? ''
                        : 'chip-no'
                  }`}
                >
                  <span className="font-semibold">{position + 1}</span>
                  {wizard(`steps.${name}`)}
                  {state === 'complete' ? <span className="sr-only">{wizard('done')}</span> : null}
                </button>
              </li>
            );
          })}
        </ol>
        <p className="mt-3 text-sm text-ink-muted" role="status">
          {wizard('progress', { current: index + 1, total: WIZARD_STEPS.length })}
        </p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
          <div
            className="h-full rounded-full bg-accent transition-[inline-size]"
            style={{ inlineSize: `${((index + 1) / WIZARD_STEPS.length) * 100}%` }}
          />
        </div>
      </nav>

      {restored ? (
        <div className="notice flex flex-wrap items-center justify-between gap-3" role="status">
          <span>{wizard('draftRestored')}</span>
          <button type="button" className="button-quiet" onClick={startOver}>
            {wizard('startOver')}
          </button>
        </div>
      ) : null}

      <div className="card flex flex-col gap-6 p-6">
        <h2
          ref={heading}
          tabIndex={-1}
          className="font-display text-2xl font-semibold outline-none"
        >
          {wizard(`steps.${step}`)}
        </h2>
        <FormError error={formError} />

        <form
          noValidate
          className="flex flex-col gap-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (isLast) void form.handleSubmit(create)();
            else void next();
          }}
        >
          {step === 'basics' ? (
            <>
              <TextField
                {...register('name', {
                  onBlur: () => {
                    void checkName();
                  },
                })}
                label={wizard('name')}
                hint={checking ? wizard('checking') : undefined}
                error={message(errors.name?.message)}
              />
              <TextAreaField
                {...register('description')}
                label={wizard('description')}
                error={message(errors.description?.message)}
              />
              <SelectField
                {...register('status')}
                label={wizard('status')}
                options={PRODUCTION_STATUSES.filter((status) => status !== 'archived').map(
                  (status) => ({
                    value: status,
                    label: statuses(status),
                  }),
                )}
                error={message(errors.status?.message)}
              />
            </>
          ) : null}

          {step === 'dates' ? (
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                {...register('startsOn')}
                type="date"
                dir="ltr"
                label={wizard('startsOn')}
                error={message(errors.startsOn?.message)}
              />
              <TextField
                {...register('endsOn')}
                type="date"
                dir="ltr"
                label={wizard('endsOn')}
                hint={wizard('datesHint')}
                error={message(errors.endsOn?.message)}
              />
            </div>
          ) : null}

          {step === 'locations' ? (
            <PickList
              legend={wizard('locationsLegend')}
              options={locations}
              selected={values.locationIds}
              onChange={(ids) => {
                setValue('locationIds', ids, { shouldDirty: true });
              }}
              emptyMessage={wizard('noLocations')}
            />
          ) : null}

          {step === 'crew' ? (
            <PickList
              legend={wizard('crewLegend')}
              options={crew}
              selected={values.crewIds}
              onChange={(ids) => {
                setValue('crewIds', ids, { shouldDirty: true });
              }}
              emptyMessage={wizard('noCrew')}
            />
          ) : null}

          {step === 'equipment' ? (
            <PickList
              legend={wizard('equipmentLegend')}
              options={equipment}
              selected={values.equipmentIds}
              onChange={(ids) => {
                setValue('equipmentIds', ids, { shouldDirty: true });
              }}
              emptyMessage={wizard('noEquipment')}
            />
          ) : null}

          {step === 'review' ? (
            <dl className="flex flex-col gap-4">
              {summary(wizard('name'), values.name ? [values.name] : [])}
              {summary(wizard('status'), [statuses(values.status)])}
              {summary(
                wizard('dates'),
                values.startsOn || values.endsOn
                  ? [`${values.startsOn || '…'} – ${values.endsOn || '…'}`]
                  : [],
              )}
              {summary(wizard('steps.locations'), names(locations, values.locationIds))}
              {summary(wizard('steps.crew'), names(crew, values.crewIds))}
              {summary(wizard('steps.equipment'), names(equipment, values.equipmentIds))}
            </dl>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-3">
              {index > 0 ? (
                <button type="button" className="button-quiet" onClick={back} disabled={isPending}>
                  {wizard('back')}
                </button>
              ) : null}
              <Link href="/productions" className="text-sm text-ink-muted">
                {t('wizard.leave')}
              </Link>
            </div>
            <button type="submit" className="button" disabled={isPending} aria-busy={isPending}>
              {isLast ? (isPending ? wizard('creating') : wizard('create')) : wizard('next')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ProductionWizard(props: ProductionWizardProps) {
  // Read once the page is in the browser: the server never sees a draft, and the first
  // render has to match what the server sent.
  const raw = useSyncExternalStore(
    () => () => undefined,
    readRawDraft,
    () => null,
  );
  const draft = useMemo(() => parseDraft(raw), [raw]);

  return <WizardBody key={draft ? 'draft' : 'fresh'} draft={draft} {...props} />;
}

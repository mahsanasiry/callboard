'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { SelectField } from '@/components/ui/select-field';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/features/auth/components/form-error';
import { useActionSubmit, useValidationMessage } from '@/features/auth/components/use-action-form';
import { updateProductionAction } from '../actions';
import { PRODUCTION_STATUSES } from '../config';
import { productionDetailsSchema, type ProductionDetailsInput } from '../schemas';

interface ProductionDetailsFormProps {
  id: string;
  defaults: ProductionDetailsInput;
  readOnly: boolean;
}

export function ProductionDetailsForm({ id, defaults, readOnly }: ProductionDetailsFormProps) {
  const t = useTranslations('Productions.detail');
  const statuses = useTranslations('Productions.statuses');
  const message = useValidationMessage();
  const locale = useLocale();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ProductionDetailsInput>({
    resolver: zodResolver(productionDetailsSchema),
    defaultValues: defaults,
  });
  const { formError, isPending, submit } = useActionSubmit(setError);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          submit(() => updateProductionAction(id, values, locale));
        })(event);
      }}
    >
      {readOnly ? <p className="notice">{t('readOnly')}</p> : null}
      <FormError error={formError} />
      <fieldset disabled={readOnly} className="flex flex-col gap-5">
        <TextField {...register('name')} label={t('name')} error={message(errors.name?.message)} />
        <TextAreaField
          {...register('description')}
          label={t('description')}
          error={message(errors.description?.message)}
        />
        <div className="grid gap-5 sm:grid-cols-3">
          <SelectField
            {...register('status')}
            label={t('status')}
            options={PRODUCTION_STATUSES.filter((status) => status !== 'archived').map(
              (status) => ({
                value: status,
                label: statuses(status),
              }),
            )}
            error={message(errors.status?.message)}
          />
          <TextField
            {...register('startsOn')}
            type="date"
            dir="ltr"
            label={t('startsOn')}
            error={message(errors.startsOn?.message)}
          />
          <TextField
            {...register('endsOn')}
            type="date"
            dir="ltr"
            label={t('endsOn')}
            error={message(errors.endsOn?.message)}
          />
        </div>
      </fieldset>
      {readOnly ? null : (
        <button
          type="submit"
          className="button self-start"
          disabled={isPending}
          aria-busy={isPending}
        >
          {isPending ? t('saving') : t('save')}
        </button>
      )}
    </form>
  );
}

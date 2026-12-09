'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale, useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { TextAreaField } from '@/components/ui/textarea-field';
import { TextField } from '@/components/ui/text-field';
import { FormError } from '@/features/auth/components/form-error';
import { useActionSubmit, useValidationMessage } from '@/features/auth/components/use-action-form';
import { Link } from '@/i18n/navigation';
import { createLocationAction, updateLocationAction } from '../actions';
import { locationSchema, type LocationInput } from '../schemas';

interface LocationFormProps {
  id: string | null;
  defaults: LocationInput;
  readOnly: boolean;
}

export function LocationForm({ id, defaults, readOnly }: LocationFormProps) {
  const form = useTranslations('Locations.form');
  const locale = useLocale();
  const message = useValidationMessage();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LocationInput>({ resolver: zodResolver(locationSchema), defaultValues: defaults });
  const { formError, isPending, submit } = useActionSubmit(setError);

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        void handleSubmit((values) => {
          submit(() =>
            id === null
              ? createLocationAction(values, locale)
              : updateLocationAction(id, values, locale),
          );
        })(event);
      }}
    >
      {readOnly ? <p className="notice">{form('readOnly')}</p> : null}
      <FormError error={formError} />
      <fieldset disabled={readOnly} className="flex flex-col gap-5">
        <TextField
          {...register('name')}
          label={form('name')}
          error={message(errors.name?.message)}
        />
        <TextField
          {...register('address')}
          dir="auto"
          label={form('address')}
          error={message(errors.address?.message)}
        />
        <TextAreaField
          {...register('parkingInfo')}
          label={form('parking')}
          error={message(errors.parkingInfo?.message)}
        />
        <TextAreaField
          {...register('accessInfo')}
          label={form('access')}
          error={message(errors.accessInfo?.message)}
        />
        <TextAreaField
          {...register('notes')}
          label={form('notes')}
          error={message(errors.notes?.message)}
        />
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        {readOnly ? null : (
          <button type="submit" className="button" disabled={isPending} aria-busy={isPending}>
            {isPending ? form('saving') : form('save')}
          </button>
        )}
        <Link href="/locations" className="button-quiet">
          {form('cancel')}
        </Link>
      </div>
    </form>
  );
}

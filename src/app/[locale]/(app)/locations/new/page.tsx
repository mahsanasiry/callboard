import { getTranslations } from 'next-intl/server';
import { LocationForm } from '@/features/locations/components/location-form';
import { Link } from '@/i18n/navigation';
import { resolveLocale, type LocaleParams } from '@/i18n/resolve-locale';
import { DeniedNotice } from '@/lib/permissions/notice';
import { can } from '@/lib/permissions/policy';
import { getSubject } from '@/lib/permissions/server';

export async function generateMetadata(props: LocaleParams) {
  const locale = await resolveLocale(props);
  const t = await getTranslations({ locale, namespace: 'Locations.form' });
  return { title: t('createTitle') };
}

export default async function NewLocationPage(props: LocaleParams) {
  await resolveLocale(props);
  const [t, subject] = await Promise.all([getTranslations('Locations'), getSubject()]);
  const decision = can(subject, 'location:create');

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/locations" className="text-sm text-ink-muted">
        {t('back')}
      </Link>
      <h1 className="text-4xl font-semibold">{t('form.createTitle')}</h1>
      {decision.allowed ? (
        <div className="card p-6">
          <LocationForm
            id={null}
            defaults={{ name: '', address: '', parkingInfo: '', accessInfo: '', notes: '' }}
            readOnly={false}
          />
        </div>
      ) : (
        <DeniedNotice decision={decision} />
      )}
    </div>
  );
}

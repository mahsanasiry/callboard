import { getTranslations } from 'next-intl/server';
import { ProductionWizard } from '@/features/productions/components/production-wizard';
import { listPickOptions } from '@/features/productions/queries';
import { Link } from '@/i18n/navigation';
import { resolveLocale, type LocaleParams } from '@/i18n/resolve-locale';
import { DeniedNotice } from '@/lib/permissions/notice';
import { can } from '@/lib/permissions/policy';
import { getSubject } from '@/lib/permissions/server';

export async function generateMetadata(props: LocaleParams) {
  const locale = await resolveLocale(props);
  const t = await getTranslations({ locale, namespace: 'Productions.wizard' });
  return { title: t('title') };
}

export default async function NewProductionPage(props: LocaleParams) {
  await resolveLocale(props);
  const [t, subject] = await Promise.all([getTranslations('Productions'), getSubject()]);
  const decision = can(subject, 'production:create');
  const options = decision.allowed ? await listPickOptions() : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link href="/productions" className="text-sm text-ink-muted">
        {t('back')}
      </Link>
      <h1 className="text-4xl font-semibold">{t('wizard.title')}</h1>
      {options ? (
        <ProductionWizard
          locations={options.locations}
          crew={options.crew}
          equipment={options.equipment}
        />
      ) : (
        <DeniedNotice decision={decision} />
      )}
    </div>
  );
}

import { useAppLanguage } from '../../shared/AppLanguageProvider.jsx';

export function SettingsGroup({ title, children }) {
  const { t } = useAppLanguage();
  return (
    <section className="settings-section">
      <h3 className="settings-section-title">{t(title)}</h3>
      <div className="settings-items-stack">{children}</div>
    </section>
  );
}

export function SettingRow({ title, description, className = '', children }) {
  const { t } = useAppLanguage();
  return (
    <div className={`settings-row ${className}`}>
      <div className="settings-text-block">
        <div className="settings-item-title">{t(title)}</div>
        {description && <div className="settings-item-sub">{typeof description === 'string' ? t(description) : description}</div>}
      </div>
      {children}
    </div>
  );
}

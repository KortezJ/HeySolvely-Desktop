import React from 'react';
import { appVersion } from '../../../shared/appVersion.js';
import GlassCard from '../GlassCard';
import { HelpCircleIcon, ExternalLinkIcon, MessageCircleIcon, MailIcon } from '../Icons';

const SupportView: React.FC = () => {
  const openExternal = (url: string) => {
    (window as any).electron?.ipcRenderer?.send('open-external', url);
  };

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h2 style={styles.title}>Help & Support</h2>
        <p style={styles.subtitle}>Get help with HeySolvely, report bugs, or contact our team.</p>
      </header>

      <div style={styles.grid}>
        <GlassCard style={styles.card} onClick={() => openExternal('https://www.heysolvely.com')}>
          <div style={styles.iconBox}>
            <MessageCircleIcon size={24} color="#5865F2" />
          </div>
          <div style={styles.cardContent}>
            <h3 style={styles.cardTitle}>Visit HeySolvely</h3>
            <p style={styles.cardText}>Find product updates and useful resources on the website.</p>
          </div>
          <ExternalLinkIcon size={14} color="rgba(255,255,255,0.2)" />
        </GlassCard>

        <GlassCard style={styles.card} onClick={() => openExternal('mailto:support@heysolvely.com')}>
          <div style={styles.iconBox}>
            <MailIcon size={24} color="#3b82f6" />
          </div>
          <div style={styles.cardContent}>
            <h3 style={styles.cardTitle}>Email Support</h3>
            <p style={styles.cardText}>Direct assistance for account and technical issues.</p>
          </div>
          <ExternalLinkIcon size={14} color="rgba(255,255,255,0.2)" />
        </GlassCard>

        <GlassCard style={styles.card} onClick={() => openExternal('https://www.heysolvely.com')}>
          <div style={styles.iconBox}>
            <HelpCircleIcon size={24} color="#10b981" />
          </div>
          <div style={styles.cardContent}>
            <h3 style={styles.cardTitle}>Knowledge Base</h3>
            <p style={styles.cardText}>Guides, FAQs, and documentation for all features.</p>
          </div>
          <ExternalLinkIcon size={14} color="rgba(255,255,255,0.2)" />
        </GlassCard>
      </div>

      <div style={styles.footer}>
        <p style={styles.version}>HeySolvely v{appVersion}</p>
        <p style={styles.copyright}>© 2026 HeySolvely. All rights reserved.</p>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '40px 60px',
    maxWidth: '1000px',
    margin: '0 auto',
    animation: 'fadeIn 0.3s ease-out',
  },
  header: {
    marginBottom: '32px',
  },
  title: {
    fontSize: '28px',
    fontWeight: 700,
    letterSpacing: '-0.02em',
    margin: '0 0 8px 0',
  },
  subtitle: {
    fontSize: '14px',
    color: 'rgba(255, 255, 255, 0.4)',
    margin: 0,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '20px',
  },
  card: {
    padding: '24px',
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    cursor: 'pointer',
    transition: 'transform 0.2s ease, background 0.2s ease',
  },
  iconBox: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    background: 'rgba(255, 255, 255, 0.03)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: '16px',
    fontWeight: 700,
    margin: '0 0 4px 0',
    color: '#fff',
  },
  cardText: {
    fontSize: '13px',
    color: 'rgba(255, 255, 255, 0.4)',
    margin: 0,
    lineHeight: '1.4',
  },
  footer: {
    marginTop: '60px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  version: {
    fontSize: '12px',
    color: 'rgba(255, 255, 255, 0.2)',
    margin: 0,
  },
  copyright: {
    fontSize: '11px',
    color: 'rgba(255, 255, 255, 0.1)',
    margin: 0,
  }
};

export default SupportView;

import type { Portfolio, PortfolioProject } from '@segundo-cerebro/shared';
import type { ReactNode } from 'react';
import { Stamp } from '@/components/ui/stamp';
import { fontFace, PAGE_CSS } from './page-css';

/** Base64 woff2 files. Without them the page falls back to the reader's own serif and sans. */
export interface PageFonts {
  inter: string;
  piazzolla: string;
}

interface PageProps {
  portfolio: Portfolio;
  fonts: PageFonts | null;
}

// Nothing runs and nothing is fetched, whatever was typed into a field.
const POLICY =
  "default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:; base-uri 'none'; form-action 'none'";

/**
 * The page recruiters open: one HTML file, in this order: who, how to talk, what was built, how to
 * talk. React escapes every text, and an empty field leaves no trace.
 */
export function PortfolioPage({ portfolio, fonts }: PageProps) {
  const { displayName, headline, about, projects } = portfolio;
  const name = displayName ?? '';
  const faces = fonts
    ? fontFace('Inter', fonts.inter) + fontFace('Piazzolla', fonts.piazzolla)
    : '';
  return (
    <html lang="pt-BR">
      {/* eslint-disable-next-line @next/next/no-head-element -- a file of its own, not a Next page */}
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="Content-Security-Policy" content={POLICY} />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{headline ? `${name}: ${headline}` : name}</title>
        {headline ? <meta name="description" content={headline} /> : null}
        <meta property="og:title" content={name} />
        {headline ? <meta property="og:description" content={headline} /> : null}
        <style dangerouslySetInnerHTML={{ __html: faces + PAGE_CSS }} />
      </head>
      <body>
        <header className="page">
          {headline ? (
            <div className="top">
              <p className="name">{name}</p>
            </div>
          ) : null}
          <div className="hero">
            <h1>{headline ?? name}</h1>
            <Contact portfolio={portfolio} />
          </div>
        </header>
        <main className="page">
          {projects.length > 0 ? (
            <section className="projects">
              <h2>Projetos</h2>
              {projects.map((project) => (
                <Project key={project.projectId} project={project} />
              ))}
            </section>
          ) : null}
          {about ? (
            <section className="about">
              <h2>Sobre mim</h2>
              <p>{about}</p>
            </section>
          ) : null}
        </main>
        <footer className="contact">
          <div className="page">
            <h2>Vamos conversar?</h2>
            <Contact portfolio={portfolio} spellOut />
          </div>
        </footer>
      </body>
    </html>
  );
}

const Out = ({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) => (
  <a href={href} className={className} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

/** One main way to talk (e-mail, else LinkedIn) and the other links beside it. */
function Contact({ portfolio, spellOut }: { portfolio: Portfolio; spellOut?: boolean }) {
  const { email, linkedinUrl, githubUrl, resumeUrl } = portfolio;
  const mail = email && `mailto:${email}?subject=${encodeURIComponent('Contato pelo portfólio')}`;
  const main = mail ?? linkedinUrl;
  return (
    <div className="actions">
      {main ? (
        <Out href={main} className="call">
          Falar comigo
        </Out>
      ) : null}
      <p className="links">
        {/* Written out: a computer without an e-mail program still lets it be copied. */}
        {spellOut && mail ? <Out href={mail}>{email}</Out> : null}
        {linkedinUrl && mail ? <Out href={linkedinUrl}>LinkedIn</Out> : null}
        {githubUrl ? <Out href={githubUrl}>GitHub</Out> : null}
        {resumeUrl ? <Out href={resumeUrl}>Currículo</Out> : null}
      </p>
    </div>
  );
}

const CODE_HOSTS = ['github.com', 'gitlab.com', 'bitbucket.org'];
const linkLabel = (url: string) =>
  CODE_HOSTS.includes(new URL(url).hostname.replace(/^www\./, ''))
    ? 'Ver o código'
    : 'Ver o projeto';

function Project({ project }: { project: PortfolioProject }) {
  const { name, description, url, problem, contribution, result, technologies, learnings } =
    project;
  return (
    <article className="project">
      <div>
        <h3>{name}</h3>
        {description ? <p className="summary">{description}</p> : null}
        {technologies.length > 0 ? <p className="tech">{technologies.join(', ')}</p> : null}
        {url ? (
          <p className="links">
            <Out href={url}>
              {linkLabel(url)}
              <Hidden> de {name}</Hidden>
            </Out>
          </p>
        ) : null}
      </div>
      <div>
        {problem || contribution || result ? (
          <dl className="story">
            {problem ? <Part title="O problema">{problem}</Part> : null}
            {contribution ? <Part title="O que eu fiz">{contribution}</Part> : null}
            {result ? (
              <Part title="O resultado" className="result">
                {result}
              </Part>
            ) : null}
          </dl>
        ) : null}
        {learnings.length > 0 ? (
          <div className="applied">
            <h4>Do estudo para a prática</h4>
            <p>O que estudei e usei neste projeto, com a data em que apliquei.</p>
            <ul>
              {learnings.map((learning) => (
                <li key={learning.id}>
                  <p>{learning.idea}</p>
                  <Stamp date={learning.appliedAt} project={name} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </article>
  );
}

function Part({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <dt>{title}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** Read aloud only: tells apart links that look the same. */
const Hidden = ({ children }: { children: ReactNode }) => (
  <span
    style={{
      position: 'absolute',
      width: 1,
      height: 1,
      overflow: 'hidden',
      clipPath: 'inset(50%)',
    }}
  >
    {children}
  </span>
);

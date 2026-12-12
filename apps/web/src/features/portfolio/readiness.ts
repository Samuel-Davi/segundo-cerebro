import type { Portfolio } from '@segundo-cerebro/shared';

/** What stops the page from doing its job, and what would make it better. */
export function readiness(portfolio: Portfolio): { missing: string[]; advice: string[] } {
  const { displayName, headline, email, linkedinUrl, projects } = portfolio;
  const missing = [
    !displayName && 'seu nome',
    !email && !linkedinUrl && 'um contato (e-mail ou LinkedIn)',
    projects.length === 0 && 'ao menos um projeto',
  ].filter((item) => item !== false);
  const untold = projects.filter((item) => !item.problem && !item.contribution && !item.result);
  const advice = [
    !headline && 'Sem a frase de apresentação, o recrutador não lê logo o que você faz.',
    untold.length > 0 && `Ainda sem história: ${untold.map((item) => item.name).join(', ')}.`,
  ].filter((item) => item !== false);
  return { missing, advice };
}

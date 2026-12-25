import {
  attentionText,
  belongsInSummary,
  OPPORTUNITY_OUTCOME_TEXT,
  opportunitiesAttention,
  opportunityText,
  projectAttention,
  sortByAttention,
  type Opportunity,
  type Project,
  type ProjectDetail,
} from '@segundo-cerebro/shared';
import type { BotMessage, Button } from './telegram-client';

/** Everything the bot says. Names and steps go as they were written: messages are plain text. */

interface When {
  timeZone: string;
  now: Date;
}
type Step = NonNullable<Project['nextStep']>;

const TODAY_PROJECTS = 3;
const LISTED_PROJECTS = 10;
const PROJECT_STEPS = 3;
const UNREAD_NAMES = 5;
const TODAY_OPPORTUNITIES = 3;
const BUTTON_LABEL = 64;

const textOnly = (text: string): BotMessage => ({ text, buttons: [] });
const numbered = (lines: string[]) => lines.map((line, i) => `${i + 1}. ${line}`).join('\n');
/** The line about what did not fit, when something did not. */
const moreInApp = (count: number) => (count > 0 ? [`E mais ${count} no app.`] : []);

function nameList(names: string[], max: number): string {
  const rest = names.length - max;
  return names.slice(0, max).join(', ') + (rest > 0 ? ` e mais ${rest}` : '');
}

/** Counted by character, so that none is cut in half. */
function buttonLabel(text: string): string {
  const characters = Array.from(text);
  if (characters.length <= BUTTON_LABEL) return text;
  return `${characters.slice(0, BUTTON_LABEL - 1).join('')}…`;
}

/** The button carries only the step: Telegram allows 64 bytes, too few for two ids. */
const doneButton = (label: string, { id }: Pick<Step, 'id'>): Button => ({
  text: buttonLabel(label),
  data: `feito:${id}`,
});

const activeByUrgency = (projects: Project[], { timeZone, now }: When) =>
  sortByAttention(
    projects.filter(({ stage }) => stage === 'ACTIVE'),
    timeZone,
    now,
  );

/** The projects' part of the day, or null when none needs attention. */
function projectsBlock(
  projects: Project[],
  { appUrl, unread = [], ...when }: When & { appUrl?: string; unread?: string[] },
): BotMessage | null {
  const urgent = activeByUrgency(projects, when).flatMap((project) => {
    const reason = attentionText(projectAttention(project, when.timeZone, when.now));
    return reason ? [{ ...project, reason }] : [];
  });
  if (urgent.length === 0) return null;

  const shown = urgent.slice(0, TODAY_PROJECTS);
  const count = urgent.length === 1 ? '1 projeto pede' : `${urgent.length} projetos pedem`;
  const items = shown.map(({ name, reason, nextStep }) => {
    const next = nextStep ? `Próximo: ${nextStep.text}` : 'Sem próximo passo';
    return `${name} · ${reason}\n   ${next}`;
  });
  const failed = nameList(unread, UNREAD_NAMES);
  return {
    text: [
      `${count} atenção:`,
      numbered(items),
      ...moreInApp(urgent.length - shown.length),
      ...(failed ? [`Não consegui ler o GitHub de: ${failed}.`] : []),
    ].join('\n\n'),
    buttons: [
      ...shown.flatMap(({ name, nextStep }) =>
        nextStep ? [doneButton(`Feito: ${name}`, nextStep)] : [],
      ),
      ...(appUrl ? [{ text: 'Abrir projetos', url: `${appUrl}/projetos` }] : []),
    ],
  };
}

/** The same for jobs and exams. The summary does not repeat a silence every day. */
function opportunitiesBlock(
  opportunities: Opportunity[],
  { appUrl, summary, timeZone, now }: When & { appUrl?: string; summary: boolean },
): BotMessage | null {
  const all = opportunitiesAttention(opportunities, timeZone, now);
  const urgent = summary ? all.filter(belongsInSummary) : all;
  if (urgent.length === 0) return null;

  const shown = urgent.slice(0, TODAY_OPPORTUNITIES);
  const count = urgent.length === 1 ? '1 candidatura pede' : `${urgent.length} candidaturas pedem`;
  const items = shown.map(({ opportunity }) => {
    const { organization, title } = opportunity;
    return `${organization}, ${title} · ${opportunityText(opportunity, timeZone, now)}`;
  });
  return {
    text: [`${count} atenção:`, numbered(items), ...moreInApp(urgent.length - shown.length)].join(
      '\n\n',
    ),
    buttons: [
      ...shown.flatMap(({ reason, opportunity: { id, organization } }) =>
        reason === 'SILENT'
          ? [{ text: buttonLabel(`Encerrar: ${organization}`), data: `encerrar:${id}` }]
          : [],
      ),
      ...(appUrl ? [{ text: 'Abrir vagas', url: `${appUrl}/vagas` }] : []),
    ],
  };
}

/** What `/hoje` and, with `greeting`, the morning summary say. Null when nothing needs attention. */
export function dayMessage(
  projects: Project[],
  opportunities: Opportunity[],
  {
    greeting = false,
    ...options
  }: When & { appUrl?: string; greeting?: boolean; unread?: string[] },
): BotMessage | null {
  const blocks = [
    projectsBlock(projects, options),
    opportunitiesBlock(opportunities, { ...options, summary: greeting }),
  ].filter((block) => block !== null);
  if (blocks.length === 0) return null;
  return {
    text: `${greeting ? 'Bom dia! ' : ''}${blocks.map(({ text }) => text).join('\n\n')}`,
    buttons: blocks.flatMap(({ buttons }) => buttons),
  };
}

export function nextStepsMessage(projects: Project[], when: When): BotMessage {
  const active = activeByUrgency(projects, when);
  if (active.length === 0) return textOnly('Nenhum projeto ativo. Classifique os seus no app.');
  const lines = active
    .slice(0, LISTED_PROJECTS)
    .map(({ name, nextStep }) => `${name}: ${nextStep?.text ?? 'sem próximo passo'}`);
  return textOnly([numbered(lines), ...moreInApp(active.length - LISTED_PROJECTS)].join('\n\n'));
}

/** For an active or paused project, the ones `findByName` returns. */
export function projectMessage(project: ProjectDetail, { timeZone, now }: When): BotMessage {
  const stage = project.stage === 'PAUSED' ? 'Pausado' : 'Ativo';
  const reason = attentionText(projectAttention(project, timeZone, now));
  const steps = project.steps.filter(({ doneOn }) => !doneOn).slice(0, PROJECT_STEPS);
  return {
    text: [
      project.name,
      reason ? `${stage} · ${reason}` : stage,
      ...(project.goal ? [`Meta: ${project.goal}`] : []),
      '',
      steps.length > 0
        ? `Próximos passos:\n${numbered(steps.map(({ text }) => text))}`
        : 'Sem próximo passo.',
    ].join('\n'),
    buttons: steps.slice(0, 1).map((step) => doneButton(`Feito: ${step.text}`, step)),
  };
}

export function pickDoneMessage(projects: Project[], when: When): BotMessage {
  const buttons = activeByUrgency(projects, when)
    .flatMap(({ name, nextStep }) =>
      nextStep ? [doneButton(`${name}: ${nextStep.text}`, nextStep)] : [],
    )
    .slice(0, LISTED_PROJECTS);
  return buttons.length > 0
    ? { text: 'Qual passo você terminou?', buttons }
    : textOnly('Nenhum passo aberto nos projetos ativos.');
}

export const stepDoneMessage = (step: Step, next: Step | null): BotMessage => ({
  text: `Feito: ${step.text}. ${next ? `Próximo: ${next.text}` : 'Sem próximo passo.'}`,
  buttons: [{ text: 'Desfazer', data: `desfazer:${step.id}` }],
});
export const stepUndoneMessage = (text: string) => textOnly(`Desfeito: ${text}.`);

type Named = Pick<Opportunity, 'id' | 'organization' | 'title'>;

export const silentClosedMessage = ({ id, organization, title }: Named): BotMessage => ({
  text: `Encerrada: ${organization}, ${title}. ${OPPORTUNITY_OUTCOME_TEXT.NO_REPLY}.`,
  buttons: [{ text: 'Desfazer', data: `reabrir:${id}` }],
});
export const reopenedMessage = ({ organization, title }: Named) =>
  textOnly(`Reaberta: ${organization}, ${title}.`);
export const ambiguousNameMessage = (projects: Project[]) => {
  const names = projects.map(({ name }) => name);
  return textOnly(`Achei mais de um: ${nameList(names, LISTED_PROJECTS)}. Escreva mais do nome.`);
};

export const NOTHING_TODAY = textOnly('Nada pede atenção hoje.');
export const NAME_NOT_FOUND = textOnly('Não achei um projeto ativo ou pausado com esse nome.');
export const ALREADY_DONE = textOnly('Esse passo já estava feito.');
export const ALREADY_OPEN = textOnly('Esse passo já está na lista.');
export const STEP_GONE = textOnly('Esse passo não existe mais.');
export const OPPORTUNITY_CHANGED = textOnly('Essa vaga já mudou. Veja no app.');
export const OPPORTUNITY_GONE = textOnly('Essa vaga não existe mais.');
export const TRY_AGAIN = textOnly('Não consegui agora. Tente de novo.');
export const HELP = textOnly(
  [
    'O que você pode pedir:',
    '',
    '/hoje: o que pede atenção agora',
    '/proximo: o próximo passo de cada projeto',
    '/proximo e parte do nome: os próximos passos de um projeto',
    '/feito: marcar um passo como feito',
    '/ajuda: esta lista',
  ].join('\n'),
);

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** Active and paused projects whose name contains `name`; an equal name wins over the others. */
export function findByName(projects: Project[], name: string): Project[] {
  const wanted = plain(name);
  const open = projects.filter(({ stage }) => stage === 'ACTIVE' || stage === 'PAUSED');
  const equal = open.filter((project) => plain(project.name) === wanted);
  return equal.length > 0 ? equal : open.filter((project) => plain(project.name).includes(wanted));
}

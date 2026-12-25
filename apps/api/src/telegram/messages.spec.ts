import type { Opportunity, Project, ProjectDetail } from '@segundo-cerebro/shared';
import {
  ambiguousNameMessage,
  dayMessage,
  findByName,
  nextStepsMessage,
  pickDoneMessage,
  projectMessage,
  reopenedMessage,
  silentClosedMessage,
  stepDoneMessage,
} from './messages';

const at = { timeZone: 'America/Manaus', now: new Date('2026-12-24T15:00:00Z') };
const appUrl = 'https://app.example.com';

/** An active project with news today and no reason for attention. */
function project(name: string, step: string | null, rest: Partial<Project> = {}): Project {
  return {
    id: `project-${name}`,
    name,
    description: null,
    url: null,
    pinned: false,
    plannedCount: 0,
    appliedCount: 0,
    createdAt: '2026-01-01T10:00:00.000Z',
    stage: 'ACTIVE',
    goal: null,
    dueOn: null,
    important: false,
    progressAt: at.now.toISOString(),
    pushedAt: null,
    nextStep: step === null ? null : { id: `step-${name}`, text: step },
    openSteps: step === null ? 0 : 1,
    doneSteps: 0,
    ...rest,
  };
}

const detail = (base: Project, open: string[] = [], done: string[] = []): ProjectDetail => ({
  ...base,
  nextStep: open[0] === undefined ? null : { id: 'open-0', text: open[0] },
  steps: [
    ...open.map((text, i) => ({ id: `open-${i}`, text, doneOn: null })),
    ...done.map((text, i) => ({ id: `done-${i}`, text, doneOn: '2026-12-01' })),
  ],
  items: [],
});

const many = (count: number, rest: Partial<Project> = {}) =>
  Array.from({ length: count }, (_, i) => project(`P${i + 1}`, `passo ${i + 1}`, rest));

const treinos = project('App de treinos', null, { progressAt: '2026-12-08T15:00:00.000Z' });
const receitas = project('App de receitas', 'revisar a busca', { important: true });
const padaria = project('Site da padaria', 'testar o formulário no celular', {
  dueOn: '2026-12-26',
});
const calmo = project('Blog', 'escrever');

describe('dayMessage, projects only', () => {
  it('lists what needs attention, most urgent first, with its buttons', () => {
    expect(dayMessage([treinos, calmo, receitas, padaria], [], { ...at, appUrl })).toEqual({
      text: `3 projetos pedem atenção:

1. Site da padaria · Vence em 2 dias
   Próximo: testar o formulário no celular
2. App de receitas · Importante
   Próximo: revisar a busca
3. App de treinos · Sem novidade há 16 dias
   Sem próximo passo`,
      buttons: [
        { text: 'Feito: Site da padaria', data: 'feito:step-Site da padaria' },
        { text: 'Feito: App de receitas', data: 'feito:step-App de receitas' },
        { text: 'Abrir projetos', url: 'https://app.example.com/projetos' },
      ],
    });
  });

  it('greets, and speaks of a single project in the singular', () => {
    const message = dayMessage([receitas], [], { ...at, greeting: true });
    expect(message?.text).toMatch(/^Bom dia! 1 projeto pede atenção:\n\n1\. App de receitas/);
    expect(message?.buttons).toEqual([
      { text: 'Feito: App de receitas', data: 'feito:step-App de receitas' },
    ]);
  });

  it('shows three and counts the rest', () => {
    const message = dayMessage(many(5, { important: true }), [], at);
    expect(message?.text).toMatch(/^5 projetos pedem atenção:/);
    expect(message?.text).toMatch(
      /3\. P3 · Importante\n {3}Próximo: passo 3\n\nE mais 2 no app\.$/,
    );
    expect(message?.text).not.toContain('P4');
    expect(message?.buttons).toHaveLength(3);
  });

  it('ends with the projects GitHub did not answer for', () => {
    const unread = (names: string[]) => dayMessage([receitas], [], { ...at, unread: names })?.text;
    expect(unread(['App de treinos'])).toMatch(
      /\n\nNão consegui ler o GitHub de: App de treinos\.$/,
    );
    expect(unread(['A', 'B', 'C', 'D', 'E'])).toMatch(/GitHub de: A, B, C, D, E\.$/);
    expect(unread(['A', 'B', 'C', 'D', 'E', 'F', 'G'])).toMatch(
      /GitHub de: A, B, C, D, E e mais 2\.$/,
    );
    expect(unread([])).not.toContain('GitHub');
  });

  it('is nothing at all without a reason, even when GitHub failed', () => {
    const paused = project('Parado', 'x', { stage: 'PAUSED', important: true });
    expect(dayMessage([calmo, paused], [], { ...at, appUrl, unread: ['Blog'] })).toBeNull();
  });
});

/** An open job applied to on `appliedOn`; today is 2026-12-24. */
function job(organization: string, rest: Partial<Opportunity> = {}): Opportunity {
  return {
    id: `job-${organization}`,
    kind: 'JOB',
    organization,
    title: 'Dev júnior',
    url: null,
    place: null,
    source: null,
    score: null,
    summary: null,
    notes: null,
    stage: 'APPLIED',
    outcome: null,
    closedOn: null,
    closesOn: null,
    appliedOn: '2026-12-20',
    repliedOn: null,
    eventOn: null,
    eventTime: null,
    imported: false,
    createdAt: at.now.toISOString(),
    ...rest,
  };
}
const interview = job('Empresa C', {
  stage: 'INTERVIEW',
  eventOn: '2026-12-25',
  eventTime: '14:00',
});
/** 18 days without reply: a day on which the summary repeats it. */
const silent = job('Empresa A', { title: 'Estágio full stack', appliedOn: '2026-12-06' });
/** 12 days without reply: between two repetitions of the summary. */
const quiet = job('Empresa B', { appliedOn: '2026-12-12' });
const open = { text: 'Abrir vagas', url: 'https://app.example.com/vagas' };
const close = ({ id, organization }: Opportunity) => ({
  text: `Encerrar: ${organization}`,
  data: `encerrar:${id}`,
});

describe('dayMessage, opportunities', () => {
  it('lists what needs attention, with a button for each silence', () => {
    expect(dayMessage([calmo], [silent, job('Empresa D'), interview], { ...at, appUrl })).toEqual({
      text: `2 candidaturas pedem atenção:

1. Empresa C, Dev júnior · Entrevista amanhã, 14:00
2. Empresa A, Estágio full stack · Sem resposta há 18 dias`,
      buttons: [close(silent), open],
    });
  });

  it('greets, in the singular, and has no link without an address', () => {
    expect(dayMessage([], [interview], { ...at, greeting: true })).toEqual({
      text: 'Bom dia! 1 candidatura pede atenção:\n\n1. Empresa C, Dev júnior · Entrevista amanhã, 14:00',
      buttons: [],
    });
  });

  it('comes after the projects, and greets only once', () => {
    const message = dayMessage([receitas], [silent], { ...at, appUrl, greeting: true });
    expect(message).toEqual({
      text: `Bom dia! 1 projeto pede atenção:

1. App de receitas · Importante
   Próximo: revisar a busca

1 candidatura pede atenção:

1. Empresa A, Estágio full stack · Sem resposta há 18 dias`,
      buttons: [
        { text: 'Feito: App de receitas', data: 'feito:step-App de receitas' },
        { text: 'Abrir projetos', url: 'https://app.example.com/projetos' },
        close(silent),
        open,
      ],
    });
  });

  it('shows three, counts the rest and offers to close only what it shows', () => {
    const list = [1, 2, 3, 4, 5].map((i) => job(`Empresa ${i}`, { appliedOn: `2026-12-0${i}` }));
    const message = dayMessage([], list, at);
    expect(message?.text).toMatch(/^5 candidaturas pedem atenção:/);
    expect(message?.text).toMatch(/3\. Empresa 3, .+\n\nE mais 2 no app\.$/);
    expect(message?.text).not.toContain('Empresa 4');
    expect(message?.buttons).toEqual(list.slice(0, 3).map(close));
  });

  it('leaves a silence between repetitions out of the summary only', () => {
    expect(dayMessage([], [quiet], at)?.text).toContain('Sem resposta há 12 dias');
    expect(dayMessage([], [quiet], { ...at, greeting: true })).toBeNull();

    const list = [quiet, silent, interview];
    expect(dayMessage([], list, at)?.text).toMatch(/^3 candidaturas/);
    const summary = dayMessage([], list, { ...at, greeting: true });
    expect(summary?.text).toMatch(/^Bom dia! 2 candidaturas/);
    expect(summary?.text).not.toContain('Empresa B');
    expect(summary?.text).not.toContain('E mais');
  });

  it('says how a silence was closed and that it was reopened', () => {
    expect(silentClosedMessage(silent)).toEqual({
      text: 'Encerrada: Empresa A, Estágio full stack. Não respondeu.',
      buttons: [{ text: 'Desfazer', data: 'reabrir:job-Empresa A' }],
    });
    expect(reopenedMessage(silent)).toEqual({
      text: 'Reaberta: Empresa A, Estágio full stack.',
      buttons: [],
    });
  });

  it('fits in 4096 characters and 64 per button with names at their longest', () => {
    const step = 's'.repeat(200);
    const projects = Array.from({ length: 200 }, (_, i) =>
      project(String(i).padEnd(60, 'n'), step, { important: true }),
    );
    const list = Array.from({ length: 200 }, (_, i) =>
      job(String(i).padEnd(120, 'o'), { title: 't'.repeat(200), appliedOn: '2026-12-06' }),
    );
    const unread = projects.map(({ name }) => name);
    const message = dayMessage(projects, list, { ...at, appUrl, greeting: true, unread })!;
    expect(message.text.length).toBeLessThanOrEqual(4096);
    for (const { text } of message.buttons) expect(text.length).toBeLessThanOrEqual(64);
    expect(silentClosedMessage(list[0]!).text.length).toBeLessThanOrEqual(4096);
  });
});

describe('nextStepsMessage', () => {
  it('gives the next step of each active project, by urgency', () => {
    const paused = project('Parado', 'x', { stage: 'PAUSED' });
    expect(nextStepsMessage([calmo, treinos, paused, padaria], at)).toEqual({
      text: [
        '1. Site da padaria: testar o formulário no celular',
        '2. App de treinos: sem próximo passo',
        '3. Blog: escrever',
      ].join('\n'),
      buttons: [],
    });
  });

  it('stops at ten', () => {
    expect(nextStepsMessage(many(10), at).text).toMatch(/10\. P10: passo 10$/);
    expect(nextStepsMessage(many(12), at).text).toMatch(/10\. P10: passo 10\n\nE mais 2 no app\.$/);
  });

  it('explains when nothing is active', () => {
    expect(nextStepsMessage([project('Novo', null, { stage: null })], at).text).toBe(
      'Nenhum projeto ativo. Classifique os seus no app.',
    );
  });
});

describe('projectMessage', () => {
  it('shows stage, reason, goal and the next three steps', () => {
    const open = ['um', 'dois', 'três', 'quatro'];
    expect(projectMessage(detail({ ...padaria, goal: 'Publicar' }, open, ['zero']), at)).toEqual({
      text: `Site da padaria
Ativo · Vence em 2 dias
Meta: Publicar

Próximos passos:
1. um
2. dois
3. três`,
      buttons: [{ text: 'Feito: um', data: 'feito:open-0' }],
    });
  });

  it('leaves out what does not exist', () => {
    expect(projectMessage(detail(calmo), at)).toEqual({
      text: 'Blog\nAtivo\n\nSem próximo passo.',
      buttons: [],
    });
    const paused = detail({ ...padaria, stage: 'PAUSED' }, [], ['zero']);
    expect(projectMessage(paused, at).text).toBe('Site da padaria\nPausado\n\nSem próximo passo.');
  });
});

describe('pickDoneMessage', () => {
  it('offers the next step of each active project that has one, by urgency', () => {
    const paused = project('Parado', 'x', { stage: 'PAUSED' });
    expect(pickDoneMessage([calmo, treinos, paused, padaria], at)).toEqual({
      text: 'Qual passo você terminou?',
      buttons: [
        {
          text: 'Site da padaria: testar o formulário no celular',
          data: 'feito:step-Site da padaria',
        },
        { text: 'Blog: escrever', data: 'feito:step-Blog' },
      ],
    });
    expect(pickDoneMessage(many(12), at).buttons).toHaveLength(10);
  });

  it('explains when there is no open step', () => {
    expect(pickDoneMessage([treinos], at)).toEqual({
      text: 'Nenhum passo aberto nos projetos ativos.',
      buttons: [],
    });
  });
});

describe('findByName', () => {
  const avo = project('Receitas da avó', null, { stage: 'PAUSED' });
  const names = (list: Project[], name: string) => findByName(list, name).map((p) => p.name);

  it.each(['RECEITAS', 'receitás', ' App de receitas '])('finds by "%s"', (name) => {
    expect(names([padaria, receitas], name)).toEqual(['App de receitas']);
  });

  it('returns every partial match, but an equal name wins', () => {
    expect(names([receitas, avo], 'receitas')).toEqual(['App de receitas', 'Receitas da avó']);
    expect(names([receitas, avo, project('Receitas', null)], 'receitas')).toEqual(['Receitas']);
  });

  it('ignores finished projects and those still to be classified', () => {
    const done = { ...receitas, stage: 'DONE' as const };
    expect(names([done, { ...receitas, stage: null }], 'receitas')).toEqual([]);
  });
});

describe('every message', () => {
  it('keeps names and steps as they were written', () => {
    const odd = project('<b>Horta</b> _x_', 'usar *y* & [z](w)', { important: true });
    const texts = [
      dayMessage([odd], [], at)?.text,
      nextStepsMessage([odd], at).text,
      pickDoneMessage([odd], at).buttons[0]?.text,
      projectMessage(detail(odd, ['usar *y* & [z](w)']), at).text,
    ];
    for (const text of texts) {
      expect(text).toContain('<b>Horta</b> _x_');
      expect(text).toContain('usar *y* & [z](w)');
    }
  });

  it('cuts only the button labels longer than 64 characters', () => {
    // 'Feito: ' takes 7 of the 64.
    const label = (step: string) => projectMessage(detail(calmo, [step]), at).buttons[0]?.text;
    expect(label('a'.repeat(57))).toBe(`Feito: ${'a'.repeat(57)}`);
    expect(label('a'.repeat(58))).toBe(`Feito: ${'a'.repeat(56)}…`);
    // A character outside the basic plane is one character, never cut in half.
    expect(label('𝒜'.repeat(58))).toBe(`Feito: ${'𝒜'.repeat(56)}…`);

    const name = 'n'.repeat(60);
    const step = 's'.repeat(200);
    const long = project(name, step, { important: true });
    const today = dayMessage([long], [], at);
    const pick = pickDoneMessage([long], at);
    for (const { text } of [...today!.buttons, ...pick.buttons]) {
      expect(text).toHaveLength(64);
      expect(text.endsWith('…')).toBe(true);
    }
    expect(today?.text).toContain(`${name} · Importante\n   Próximo: ${step}`);
  });

  it('fits in 4096 characters with everything at its longest', () => {
    const step = 's'.repeat(200);
    const longest = Array.from({ length: 200 }, (_, i) =>
      project(String(i).padEnd(60, 'n'), step, { important: true, goal: 'g'.repeat(200) }),
    );
    const names = longest.map(({ name }) => name);
    const texts = [
      dayMessage(longest, [], { ...at, appUrl, greeting: true, unread: names })?.text,
      nextStepsMessage(longest, at).text,
      projectMessage(detail(longest[0]!, Array(100).fill(step)), at).text,
      pickDoneMessage(longest, at).text,
      ambiguousNameMessage(longest).text,
      stepDoneMessage({ id: '1', text: step }, { id: '2', text: step }).text,
    ];
    for (const text of texts) expect(text?.length).toBeLessThanOrEqual(4096);
  });
});

import { createProjectSchema } from '@bifrost/shared';
import { useQuery } from '@tanstack/react-query';
import { Check, Circle, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCreateApiKey } from '../../api/apiKeys.js';
import { apiFetch } from '../../api/client.js';
import { useCreateDeployment, deploymentKeys } from '../../api/deployments.js';
import { fieldErrors, validationErrors } from '../../api/errors.js';
import { useCreateProject } from '../../api/projects.js';
import { BrandMark } from '../../components/BrandMark.jsx';
import { CopyButton } from '../../components/CopyButton.jsx';
import { Alert, Button, TextField } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { formatDuration } from '../../lib/format.js';
import { githubActionsStep } from '../settings/ciSnippet.js';
import { Confetti } from './Confetti.jsx';
import { GOALS } from './goals.js';

const STEPS = 5;
const ENVIRONMENTS = ['production', 'staging', 'preview'];

/**
 * The guided first run: one question per screen, after incident.io's onboarding, ending on
 * the first deployment. 1, how often the team ships today (sets a first goal); 2, name the
 * project; 3, the CI step with a fresh key; 4, wait for the first deployment with a
 * getting-started checklist (Stripe's setup list); 5, celebrate it. Everything it creates
 * goes through the same API as the rest of the app.
 */
export function FirstRunPage() {
  const [step, setStep] = useState(1);
  const [goal, setGoal] = useState(null);
  const [project, setProject] = useState(null);
  const [apiKey, setApiKey] = useState(null);
  const [first, setFirst] = useState(null);

  return (
    <div className="relative mx-auto max-w-xl py-4 sm:py-8">
      <title>Set up a project · Bifrost</title>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-80 bg-aurora opacity-60"
      />
      <BrandMark className="size-9" />
      <ol aria-label={`Step ${step} of ${STEPS}`} className="mt-5 mb-8 flex gap-1.5">
        {Array.from({ length: STEPS }, (_, index) => (
          <li
            key={index}
            className={cx(
              'h-1 flex-1 rounded-full transition-colors duration-500',
              index < step ? 'bg-level-high' : 'bg-muted',
            )}
          />
        ))}
      </ol>

      <div key={step} className="animate-unfold">
        {step === 1 && <GoalStep goal={goal} onPick={setGoal} onNext={() => setStep(2)} />}
        {step === 2 && (
          <ProjectStep
            onCreated={(created) => {
              setProject(created);
              setStep(3);
            }}
          />
        )}
        {step === 3 && (
          <CiStep project={project} apiKey={apiKey} onKey={setApiKey} onNext={() => setStep(4)} />
        )}
        {step === 4 && (
          <ListenStep
            project={project}
            onFirst={(deployment) => {
              setFirst(deployment);
              setStep(5);
            }}
          />
        )}
        {step === 5 && <CelebrateStep project={project} deployment={first} goal={goal} />}
      </div>
    </div>
  );
}

function Heading({ children, lede }) {
  return (
    <>
      <h1 className="text-[1.7rem] leading-tight font-bold text-fg sm:text-[2rem]">{children}</h1>
      {lede && <p className="mt-2 text-fg-subtle">{lede}</p>}
    </>
  );
}

function GoalStep({ goal, onPick, onNext }) {
  return (
    <>
      <Heading lede="A rough guess is fine. It sets your first goal.">
        How often does your team ship today?
      </Heading>
      <div
        role="radiogroup"
        aria-label="How often you ship"
        className="mt-6 grid grid-cols-2 gap-3"
      >
        {GOALS.map((option) => {
          const isOn = goal?.id === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isOn}
              onClick={() => onPick(option)}
              className={cx(
                'relative flex h-28 flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left transition-[border-color,background-color,translate] duration-200 hover:-translate-y-0.5',
                isOn
                  ? 'border-level-high bg-level-high/8'
                  : 'border-line bg-surface hover:border-line-strong',
              )}
            >
              <span className="font-display text-lg font-bold text-fg">{option.label}</span>
              <span className="text-xs text-fg-subtle">{option.hint}</span>
              {/* Dots for how many deploys a week it means: more dots, more often. */}
              <span
                aria-hidden="true"
                className="absolute top-4 right-4 flex max-w-20 flex-wrap justify-end gap-1"
              >
                {Array.from({ length: option.dots }, (_, index) => (
                  <i
                    key={index}
                    style={{ animationDelay: `${index * 25}ms` }}
                    className={cx(
                      'size-1.5 rounded-full',
                      isOn ? 'animate-drop bg-level-high' : 'bg-fg-faint',
                    )}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      {goal && (
        <p className="mt-4 animate-unfold rounded-xl border border-level-high/40 bg-level-high/8 px-4 py-3 text-sm text-fg-secondary">
          Your first goal: <strong className="text-level-high">{goal.goal}</strong>. {goal.why}
        </p>
      )}
      <Button className="mt-6" disabled={!goal} onClick={onNext}>
        Continue
      </Button>
    </>
  );
}

function ProjectStep({ onCreated }) {
  const createProject = useCreateProject();
  const [environments, setEnvironments] = useState(['production', 'staging']);
  const [clientErrors, setClientErrors] = useState({});
  const errors = { ...fieldErrors(createProject.error), ...clientErrors };

  function toggle(environment) {
    setEnvironments((current) =>
      current.includes(environment)
        ? current.filter((env) => env !== environment)
        : [...current, environment],
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    const parsed = createProjectSchema.safeParse({
      name: new FormData(event.currentTarget).get('name'),
      environments: ENVIRONMENTS.filter((env) => environments.includes(env)),
    });
    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    createProject.mutate(parsed.data, { onSuccess: onCreated });
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Heading lede="One project per app or service you deploy.">What are you shipping?</Heading>
      <TextField label="Name" name="name" error={errors.name} className="mt-6" autoFocus />
      <fieldset className="mt-5">
        <legend className="text-sm font-medium text-fg-secondary">
          Environments. Production is the one that gets rated.
        </legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {ENVIRONMENTS.map((environment) => {
            const isOn = environments.includes(environment);
            return (
              <button
                key={environment}
                type="button"
                aria-pressed={isOn}
                onClick={() => toggle(environment)}
                className={cx(
                  'h-8 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
                  isOn ? 'bg-level-high text-canvas' : 'bg-muted text-fg-subtle hover:text-fg',
                )}
              >
                {environment}
              </button>
            );
          })}
        </div>
        {errors.environments && <p className="mt-2 text-sm text-bad">{errors.environments}</p>}
      </fieldset>
      {createProject.error && !errors.name && (
        <Alert tone="error" title="Could not create the project" className="mt-4">
          {createProject.error.message}
        </Alert>
      )}
      <Button type="submit" className="mt-6" isLoading={createProject.isPending}>
        Continue
      </Button>
    </form>
  );
}

function CiStep({ project, apiKey, onKey, onNext }) {
  const createKey = useCreateApiKey(project.id);
  const environment = project.environments.includes('production')
    ? 'production'
    : project.environments.at(-1);
  const snippet = githubActionsStep({ origin: window.location.origin, environment });

  // The key is made as soon as this step opens, so the reader only has to copy. The ref
  // keeps it to one key when React runs the effect twice in development.
  const requested = useRef(false);
  const { mutate } = createKey;
  useEffect(() => {
    if (apiKey || requested.current) return;
    requested.current = true;
    mutate({ name: 'GitHub Actions' }, { onSuccess: onKey });
  }, [apiKey, mutate, onKey]);

  return (
    <>
      <Heading lede="Two things to copy, then you are done with setup.">
        Add one step to your pipeline
      </Heading>
      <h2 className="mt-6 text-sm font-semibold text-fg">
        1. Save this key as a repository secret named{' '}
        <code className="font-mono text-xs">BIFROST_API_KEY</code>
      </h2>
      {apiKey ? (
        <div className="mt-2 flex items-center gap-2">
          <code
            aria-label="New API key"
            className="min-w-0 flex-1 truncate rounded-lg bg-code px-3 py-2 font-mono text-xs text-fg-secondary"
          >
            {apiKey.key}
          </code>
          <CopyButton text={apiKey.key} label="Copy key" />
        </div>
      ) : createKey.error ? (
        <Alert tone="error" title="Could not create a key" className="mt-2">
          {createKey.error.message}
        </Alert>
      ) : (
        <p role="status" className="mt-2 text-sm text-fg-subtle">
          Creating a key...
        </p>
      )}
      <p className="mt-1 text-xs text-fg-faint">
        It is shown only once. You can make more under the project&apos;s Settings.
      </p>

      <div className="mt-5 flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-fg">
          2. Add this step at the end of your deploy job
        </h2>
        <CopyButton text={snippet} label="Copy step" />
      </div>
      <pre
        aria-label="GitHub Actions step"
        tabIndex={0}
        className="mt-2 max-h-56 overflow-auto rounded-lg bg-code p-4 font-mono text-xs leading-relaxed text-fg-secondary"
      >
        {snippet}
      </pre>
      <Button className="mt-6" disabled={!apiKey} onClick={onNext}>
        I added it
      </Button>
    </>
  );
}

const POLL_MS = 3000;

function ListenStep({ project, onFirst }) {
  const recordTest = useCreateDeployment(project.id);
  // Asks every few seconds for the newest deployment until there is one.
  const { data } = useQuery({
    queryKey: [...deploymentKeys.all(project.id), 'first'],
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${project.id}/deployments?page=1&limit=1`, { signal }),
    refetchInterval: POLL_MS,
  });
  const latest = data?.data?.[0];

  useEffect(() => {
    if (latest) onFirst(latest);
  }, [latest, onFirst]);

  const environment = project.environments.includes('production')
    ? 'production'
    : project.environments.at(-1);

  return (
    <>
      <Heading lede="Run your deploy job. This page notices the deployment by itself.">
        Listening for your first deployment
      </Heading>
      <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface py-8">
        <span aria-hidden="true" className="relative grid size-16 place-items-center">
          <span className="absolute inset-0 animate-ping-soft rounded-full text-level-high" />
          <span className="size-4 rounded-full bg-level-high" />
        </span>
        <p role="status" className="font-semibold text-fg">
          Waiting on {project.name}
        </p>
        <Button
          variant="secondary"
          size="sm"
          isLoading={recordTest.isPending}
          onClick={() => recordTest.mutate({ environment, status: 'success' })}
        >
          No CI handy? Record a test deployment
        </Button>
      </div>

      <section
        aria-labelledby="getting-started"
        className="mt-5 rounded-2xl border border-line bg-surface p-5"
      >
        <h2 id="getting-started" className="font-display text-base font-bold text-fg">
          Getting started
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          <Task done>Create the project</Task>
          <Task done>Add the CI step</Task>
          <Task active>Receive the first deployment</Task>
          <Task>Log your first incident</Task>
          <Task>Add the DORA badge to your README</Task>
        </ul>
      </section>
    </>
  );
}

function Task({ done = false, active = false, children }) {
  const Icon = done ? Check : active ? LoaderCircle : Circle;
  return (
    <li
      className={cx(
        'flex items-center gap-2.5',
        done ? 'text-fg-faint line-through' : 'text-fg-secondary',
      )}
    >
      <Icon
        aria-hidden="true"
        className={cx(
          'size-4 shrink-0',
          done && 'text-level-high',
          active && 'animate-spin text-level-medium',
        )}
      />
      {children}
      <span className="sr-only">{done ? ' (done)' : active ? ' (in progress)' : ''}</span>
    </li>
  );
}

function CelebrateStep({ project, deployment, goal }) {
  const lead = deployment?.leadTimeSeconds;
  return (
    <div className="relative">
      <Confetti />
      <Heading
        lede={`${deployment?.commitSha?.slice(0, 7) ?? 'Your deployment'} reached ${deployment?.environment ?? 'production'}.`}
      >
        Your first deployment crossed the bridge
      </Heading>
      <div className="mt-6 rounded-2xl border border-line bg-surface p-6">
        {lead !== null && lead !== undefined ? (
          <>
            <p className="text-xs text-fg-subtle">Its change lead time</p>
            <p className="font-display text-5xl font-bold tracking-tight text-level-elite">
              {formatDuration(lead)}
            </p>
          </>
        ) : (
          <p className="text-sm text-fg-secondary">
            Recorded. Runs from CI also send the commit time, which gives each change its lead time.
          </p>
        )}
        {goal && (
          <p className="mt-3 text-sm text-fg-subtle">
            Your goal is to <span className="font-semibold text-level-high">{goal.goal}</span>. The
            dashboard tracks it from here.
          </p>
        )}
      </div>
      <Link
        to={`/projects/${project.id}`}
        className="mt-6 inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-medium text-canvas transition-colors hover:bg-primary-hover"
      >
        Open the dashboard
      </Link>
    </div>
  );
}

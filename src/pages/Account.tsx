/** /cuenta — sign in / sign up (guests) or account management (signed-in users). */
import type { ComponentChildren, TargetedSubmitEvent } from "preact";
import { useState } from "preact/hooks";
import type { PageProps } from "@/app";
import { Icon } from "@/components/ui/icons";
import { Button, Card, PageHeader, SectionTitle, Segmented, Skeleton, Toggle } from "@/components/ui/UI";
import {
  deleteAccount,
  reconnect,
  signIn,
  signOut,
  signUp,
  useAccount,
  type AccountState,
} from "@/lib/account/client";
import {
  EMPTY_PASSWORD,
  PASSWORD_MIN,
  signInErrors,
  signUpErrors,
  type AuthFormInput,
  type FormErrors,
} from "@/lib/account/types";
import { isEmptyProgress, totals } from "@/lib/progress/model";
import { useProgress } from "@/lib/progress/store";
import { navigate } from "@/router";

const INPUT = "h-12 rounded-xl border-2 border-line bg-bg px-3 font-normal outline-none focus:border-sky";

/** A field's error, announced when it appears. */
const FieldError = ({ message }: { message: string | undefined }) =>
  message ? (
    <p role="alert" className="text-sm font-semibold text-bad">
      {message}
    </p>
  ) : null;

/** A labelled field, with its error (if any) under it. */
function Field({ label, error, children }: { label: string; error?: string; children: ComponentChildren }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex flex-col gap-1 text-sm font-semibold">
        {label}
        {children}
      </label>
      <FieldError message={error} />
    </div>
  );
}

/** Something sent to the server: `busy` from then on (also once it's done: the page is left), unless it fails. */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      navigate("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Algo ha fallado. Inténtalo de nuevo.");
      setBusy(false);
    }
  };
  return { busy, error, run, clear: () => setError(null) };
}

/** What a form's fields hold when it's sent. */
const fieldsOf = (form: HTMLFormElement): AuthFormInput => {
  const data = new FormData(form);
  const text = (name: keyof AuthFormInput) => String(data.get(name) ?? "");
  return { username: text("username"), password: text("password"), repeat: text("repeat") };
};

function AuthForm({ account }: { account: AccountState }) {
  const progress = useProgress();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [adopt, setAdopt] = useState(true);
  const [errors, setErrors] = useState<FormErrors>({});
  const { busy, error, run, clear } = useAction();
  const register = mode === "register";

  const submit = (event: TargetedSubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const fields = fieldsOf(event.currentTarget);
    const found = (register ? signUpErrors : signInErrors)(fields);
    setErrors(found);
    const [first] = Object.keys(found);
    if (first) return event.currentTarget.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    const { username, password } = fields;
    void run(() => (register ? signUp : signIn)({ username, password }, adopt));
  };
  // Once it's been told, a field's problem goes as soon as it's being solved.
  const typed = (event: Event) => {
    const { name } = event.target as HTMLInputElement;
    if (name in errors) setErrors({ ...errors, [name]: undefined });
  };

  return (
    <Card className="flex flex-col gap-4">
      <Segmented
        value={mode}
        onChange={(chosen) => {
          setMode(chosen);
          setErrors({});
          clear();
        }}
        options={[
          { value: "login", label: "Iniciar sesión" },
          { value: "register", label: "Crear cuenta" },
        ]}
      />
      <form noValidate onSubmit={submit} onInput={typed} className="flex flex-col gap-3">
        <Field label="Nombre de usuario" error={errors.username}>
          <input
            className={INPUT}
            name="username"
            aria-invalid={errors.username ? "true" : undefined}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellcheck={false}
          />
        </Field>
        <Field
          label={register ? `Contraseña (mínimo ${PASSWORD_MIN} caracteres)` : "Contraseña"}
          error={errors.password}
        >
          <input
            className={INPUT}
            type="password"
            name="password"
            aria-invalid={errors.password ? "true" : undefined}
            autoComplete={register ? "new-password" : "current-password"}
          />
        </Field>
        {register && (
          <Field label="Repite la contraseña" error={errors.repeat}>
            <input
              className={INPUT}
              type="password"
              name="repeat"
              aria-invalid={errors.repeat ? "true" : undefined}
              autoComplete="new-password"
            />
          </Field>
        )}
        {!isEmptyProgress(progress) && (
          <Toggle
            checked={adopt}
            onChange={setAdopt}
            label="Añadir a la cuenta lo que has practicado"
            description={`${totals(progress).answered} respuestas en esta visita${account.expired ? " (antes de que caducara la sesión)" : " como invitado"}.`}
          />
        )}
        {error && <p className="text-sm font-semibold text-bad">{error}</p>}
        <Button type="submit" size="lg" variant="sky" full disabled={busy}>
          {busy && <Icon name="loader-circle" size={20} className="animate-spin" />}
          {register ? "Crear cuenta" : "Entrar"}
        </Button>
      </form>
      <p className="text-sm text-muted">
        {register
          ? "Tu progreso y tus ajustes se guardarán en tu cuenta y los tendrás en todos tus dispositivos."
          : "¿No tienes cuenta? Elige «Crear cuenta». También puedes seguir como invitado: podrás practicar igual, pero tu progreso no se guardará al cerrar la app."}
      </p>
    </Card>
  );
}

function SaveStatusLine({ save }: { save: AccountState["save"] }) {
  if (save === "error")
    return (
      <p className="flex items-center gap-2 text-sm font-semibold text-bad">
        <Icon name="cloud-off" size={18} /> No se pudieron guardar los últimos cambios. Se reintentará
        automáticamente.
      </p>
    );
  if (save === "saving" || save === "pending")
    return (
      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon name="loader-circle" size={18} className="animate-spin" /> Guardando…
      </p>
    );
  return (
    <p className="flex items-center gap-2 text-sm text-ok">
      <Icon name="cloud-check" size={18} /> Todo tu progreso está guardado en tu cuenta.
    </p>
  );
}

function AccountPanel({ account }: { account: AccountState }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [missing, setMissing] = useState(false);
  const { busy, error, run } = useAction();

  const remove = (event: TargetedSubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { password } = fieldsOf(event.currentTarget);
    setMissing(!password);
    if (password) void run(() => deleteAccount(password));
    else event.currentTarget.querySelector("input")?.focus();
  };

  return (
    <>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-sky text-2xl font-black text-white uppercase">
            {account.username?.[0]}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-muted">Sesión iniciada como</p>
            <p className="truncate text-xl font-black">{account.username}</p>
          </div>
        </div>
        <SaveStatusLine save={account.save} />
        <Button variant="secondary" onClick={() => void run(signOut)} disabled={busy} className="self-start">
          <Icon name="log-out" size={18} /> Cerrar sesión
        </Button>
      </Card>

      <SectionTitle>Zona peligrosa</SectionTitle>
      <Card className="flex flex-col gap-3">
        {!confirmDelete ? (
          <Button variant="ghost" className="self-start text-bad" onClick={() => setConfirmDelete(true)}>
            <Icon name="trash-2" size={18} /> Borrar mi cuenta
          </Button>
        ) : (
          <form
            noValidate
            className="flex flex-col gap-3 rounded-2xl bg-bad-soft p-3"
            onSubmit={remove}
            onInput={() => setMissing(false)}
          >
            <p className="text-sm font-semibold text-bad">
              Se borrarán tu cuenta, tu progreso y tus ajustes. No se puede deshacer. Escribe tu contraseña
              para confirmarlo.
            </p>
            <input
              className={INPUT}
              type="password"
              name="password"
              aria-label="Tu contraseña"
              aria-invalid={missing ? "true" : undefined}
              autoComplete="current-password"
            />
            <FieldError message={missing ? EMPTY_PASSWORD : undefined} />
            <div className="flex gap-2">
              <Button type="submit" variant="bad" size="sm" disabled={busy}>
                Sí, borrar mi cuenta
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(false)}>
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </Card>
      {error && <p className="mt-3 text-sm font-semibold text-bad">{error}</p>}
    </>
  );
}

export default function AccountPage(_: PageProps) {
  const account = useAccount();
  const [retrying, setRetrying] = useState(false);
  if (account.status === "loading") return <Skeleton className="h-96 rounded-3xl" />;
  return (
    <>
      <PageHeader
        title="Tu cuenta"
        subtitle={
          account.status === "user"
            ? undefined
            : "Entra para guardar tu progreso y usarlo en todos tus dispositivos."
        }
      />
      {account.status === "offline" && (
        <Card tone="gold" className="mb-4 flex flex-col gap-2">
          <p className="font-semibold">
            No se puede conectar con el servidor. Puedes practicar como invitado, pero no se guardará nada.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            disabled={retrying}
            onClick={() => {
              setRetrying(true);
              void reconnect().finally(() => setRetrying(false));
            }}
          >
            <Icon name="refresh-cw" size={16} className={retrying ? "animate-spin" : undefined} /> Reintentar
          </Button>
        </Card>
      )}
      {account.expired && account.status !== "user" && (
        <Card tone="gold" className="mb-4 flex items-center gap-2 font-semibold">
          <Icon name="user-round" size={20} className="shrink-0" /> Tu sesión ha terminado. Vuelve a entrar
          para seguir guardando tu progreso.
        </Card>
      )}
      {account.status === "user" ? <AccountPanel account={account} /> : <AuthForm account={account} />}
    </>
  );
}

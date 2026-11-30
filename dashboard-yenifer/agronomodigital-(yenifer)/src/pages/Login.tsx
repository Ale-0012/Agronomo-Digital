import { Component, useState, type ErrorInfo, type FormEvent, type ReactNode } from "react";
import { AtSign, Leaf, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { login, register } from "../services/authService";
import { ApiError } from "../services/httpClient";
import { getAccessToken } from "../services/session";

type LoginBoundaryProps = { children: ReactNode };
type LoginBoundaryState = { hasError: boolean };

class LoginRenderBoundary extends Component<LoginBoundaryProps, LoginBoundaryState> {
  state: LoginBoundaryState = { hasError: false };

  static getDerivedStateFromError(): LoginBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("No se pudo mostrar la vista de acceso.", error, info);
  }

  override render() {
    if (this.state.hasError) {
      return <main role="alert">Ocurrió un problema al mostrar el formulario. Recarga la página para intentarlo de nuevo.</main>;
    }

    return this.props.children;
  }
}

function LoginForm() {
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [registering, setRegistering] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");

  if (getAccessToken()) return <Navigate to="/" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      if (registering) {
        const created = await register({
          usuario: username.trim(),
          nombre: fullName.trim(),
          correo: email.trim(),
          contrasena: password,
        });
        if (created.local) {
          navigate("/", { replace: true });
          return;
        }
        setIdentifier(created.usuario);
        setPassword("");
        setRegistering(false);
        setSuccess("Tu cuenta fue creada. Inicia sesión con tu usuario y contraseña.");
      } else {
        await login(identifier.trim(), password);
        navigate("/", { replace: true });
      }
    } catch (loginError) {
      setError(
        loginError instanceof ApiError
          ? loginError.message.replace(/\b(api|backend)\b/gi, "servicio")
          : "No se pudo iniciar sesión. Inténtalo nuevamente.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-welcome" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="login-brand-icon"><Leaf size={23} /></span>
          <span>AgrónomoDigital</span>
        </div>

        <div className="login-intro">
          <p className="login-eyebrow">Tu aliado en cada cosecha</p>
          <h1 id="login-title">Bienvenido a AgrónomoDigital</h1>
          <p>Información y herramientas para tomar mejores decisiones en el campo.</p>
        </div>

        <div className="login-mascot-stage" aria-label="Don Agro te da la bienvenida">
          <div className="login-mascot-motion">
            <img
              src="/images/mascots/don-agro-saludo.png"
              alt="Don Agro saluda con una sonrisa amable"
              fetchPriority="high"
            />
            <span className="login-mascot-blink login-mascot-blink-left" aria-hidden="true" />
            <span className="login-mascot-blink login-mascot-blink-right" aria-hidden="true" />
          </div>
          <div className="login-mascot-caption">
            <span className="login-caption-dot" />
            Don Agro · Tu compañero del campo
          </div>
        </div>
        <p className="login-footer-note">Cultivamos decisiones con información.</p>
      </section>

      <section className="login-form-panel" aria-labelledby="login-form-title">
        <div className="login-form-card">
          <div className="login-mobile-brand">
            <span className="login-brand-icon"><Leaf size={22} /></span>
            <span>AgrónomoDigital</span>
          </div>
          <p className="login-form-eyebrow">{registering ? "Únete a AgrónomoDigital" : "Acceso a tu cuenta"}</p>
          <h2 id="login-form-title">{registering ? "Crear cuenta" : "Iniciar sesión"}</h2>
          <p className="login-form-subtitle">{registering ? "Completa tus datos para crear tu cuenta." : "Ingresa tus datos para continuar."}</p>

          <form className="login-form" onSubmit={handleSubmit}>
            {registering && <>
              <label htmlFor="register-name">Nombre completo</label>
              <div className="login-input-wrap"><UserRound size={18} aria-hidden="true" /><input id="register-name" name="name" type="text" placeholder="Tu nombre completo" autoComplete="name" minLength={2} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} required /></div>
              <label htmlFor="register-username">Nombre de usuario</label>
              <div className="login-input-wrap"><UserRound size={18} aria-hidden="true" /><input id="register-username" name="username" type="text" placeholder="Ej. agricultor" autoComplete="username" minLength={3} maxLength={30} pattern="^[a-zA-Z][a-zA-Z0-9._\-]*$" value={username} onChange={(event) => setUsername(event.target.value)} required /></div>
              <label htmlFor="register-email">Correo electrónico</label>
              <div className="login-input-wrap"><AtSign size={18} aria-hidden="true" /><input id="register-email" name="email" type="email" placeholder="tucorreo@ejemplo.com" autoComplete="email" maxLength={150} value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
            </>}
            {!registering && <>
              <label htmlFor="login-email">Usuario o correo electrónico</label>
              <div className="login-input-wrap">
                <Mail size={18} aria-hidden="true" />
                <input
                  id="login-email"
                  name="identifier"
                  type="text"
                  placeholder="Usuario o correo"
                  autoComplete="username"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  required
                />
              </div>
            </>}

            <label htmlFor="login-password">Contraseña</label>
            <div className="login-input-wrap">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="login-password"
                name="password"
                type="password"
                placeholder="Tu contraseña"
                autoComplete={registering ? "new-password" : "current-password"}
                minLength={registering ? 8 : undefined}
                maxLength={72}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            {success && <p className="text-sm text-green-800" role="status">{success}</p>}
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <button type="submit" className="login-submit" disabled={submitting}>
              {submitting ? (registering ? "Creando cuenta…" : "Ingresando…") : (registering ? "Crear cuenta" : "Iniciar sesión")}
            </button>
          </form>

          <p className="login-form-note">
            {registering ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}
            <a href="#cuenta" onClick={(event) => { event.preventDefault(); setRegistering((value) => !value); setError(""); setSuccess(""); }}>{registering ? "Inicia sesión" : "Crear cuenta"}</a>
            {!registering && <> · ¿Necesitas ayuda? <a href="mailto:soporte@agronomodigital.com">Contacta a soporte</a></>}
          </p>
        </div>
        <p className="login-legal">© AgrónomoDigital · Gestión agrícola</p>
      </section>
    </main>
  );
}

export default function Login() {
  return (
    <LoginRenderBoundary>
      <LoginForm />
    </LoginRenderBoundary>
  );
}

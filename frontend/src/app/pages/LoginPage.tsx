import { useEffect, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import logo from '../../assets/images/babycare-logo.png';
import { API_URL, lerRespostaApi } from '../api';
import { solicitarTexto } from '../../js/core/ui.js';

type Message = {
  text: string;
  type: 'error' | 'success' | '';
};

function getPostLoginDestination(): string {
  const savedDestination = sessionStorage.getItem('babycare:returnAfterLogin');
  sessionStorage.removeItem('babycare:returnAfterLogin');
  sessionStorage.removeItem('babycare:sessionExpired');

  if (!savedDestination) {
    return '/dashboard';
  }

  try {
    const destination = new URL(savedDestination, window.location.origin);
    const path = destination.pathname.replace(/\/+$/u, '').replace(/\.html$/u, '');

    if (
      destination.origin !== window.location.origin ||
      ['/login', '/redefinir-senha'].includes(path)
    ) {
      return '/dashboard';
    }

    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return '/dashboard';
  }
}

function LoginPage() {
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [lembrar, setLembrar] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [mensagem, setMensagem] = useState<Message>({ text: '', type: '' });

  useEffect(() => {
    if (sessionStorage.getItem('babycare:sessionExpired') === '1') {
      sessionStorage.removeItem('babycare:sessionExpired');
      setMensagem({ text: 'Sua sessão expirou. Entre novamente para continuar.', type: 'error' });
    }

    const controller = new AbortController();
    let active = true;

    fetch(`${API_URL}/perfil`, {
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (resposta) => {
        if (resposta.ok && active) {
          navigate('/dashboard', { replace: true });
        } else if (resposta.status !== 401 && active) {
          setMensagem({
            text: 'Não foi possível verificar sua sessão. Você ainda pode tentar entrar.',
            type: 'error',
          });
        }
      })
      .catch((erro: unknown) => {
        if (active && !(erro instanceof DOMException && erro.name === 'AbortError')) {
          setMensagem({
            text: 'Não foi possível verificar sua sessão. Você ainda pode tentar entrar.',
            type: 'error',
          });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [navigate]);

  function validarFormulario(): boolean {
    const emailNormalizado = email.trim();

    if (!emailNormalizado || !senha) {
      setMensagem({ text: 'Preencha seu e-mail e sua senha.', type: 'error' });
      return false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(emailNormalizado)) {
      setMensagem({ text: 'Digite um e-mail válido.', type: 'error' });
      return false;
    }

    return true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMensagem({ text: '', type: '' });

    if (!validarFormulario()) {
      return;
    }

    setCarregando(true);

    try {
      const resposta = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), senha }),
        credentials: 'include',
        cache: 'no-store',
      });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.mensagem || 'Não foi possível realizar o login.');
      }

      if (!resultado.usuario) {
        throw new Error('O servidor não retornou uma sessão válida.');
      }

      const armazenamento = lembrar ? localStorage : sessionStorage;
      const outroArmazenamento = lembrar ? sessionStorage : localStorage;
      outroArmazenamento.removeItem('babycareUsuario');
      armazenamento.setItem('babycareUsuario', JSON.stringify(resultado.usuario));

      setMensagem({ text: 'Login realizado. Redirecionando...', type: 'success' });
      navigate(getPostLoginDestination());
    } catch (erro: unknown) {
      const text =
        erro instanceof TypeError
          ? 'Não foi possível conectar ao servidor. Verifique se o backend está rodando.'
          : erro instanceof Error
            ? erro.message
            : 'Não foi possível realizar o login.';
      setMensagem({ text, type: 'error' });
    } finally {
      setCarregando(false);
    }
  }

  async function handleForgotPassword() {
    const emailInformado = await solicitarTexto(
      'Informe seu e-mail cadastrado:',
      'Recuperar senha',
      {
        label: 'E-mail',
        placeholder: 'seuemail@babycare.com',
        tipo: 'email',
        autocomplete: 'email',
        botaoConfirmar: 'Enviar instruções',
      }
    );
    if (!emailInformado?.trim()) {
      return;
    }

    try {
      const resposta = await fetch(`${API_URL}/auth/esqueci-senha`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInformado.trim() }),
        credentials: 'include',
      });
      const resultado = await lerRespostaApi(resposta);

      if (!resposta.ok) {
        throw new Error(resultado.mensagem || 'Não foi possível processar a solicitação.');
      }

      setMensagem({
        text:
          resultado.mensagem ||
          'Se o e-mail estiver cadastrado, você receberá instruções.',
        type: 'success',
      });
    } catch (erro: unknown) {
      setMensagem({
        text: erro instanceof Error ? erro.message : 'Não foi possível processar a solicitação.',
        type: 'error',
      });
    }
  }

  const entrance = shouldReduceMotion
    ? { initial: false as const }
    : { initial: { opacity: 0, y: 12 } };

  return (
    <main className="login-screen">
      <motion.section
        className="login-area"
        {...entrance}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.36, ease: 'easeOut' }}
        aria-label="Área de login Babycare"
      >
        <div className="login-content">
          <a className="brand" href="/login" aria-label="Ir para o início da Babycare">
            <img className="brand-logo" src={logo} alt="Babycare" />
          </a>

          <div className="welcome-copy">
            <p className="eyebrow">Área restrita</p>
            <h1>Bem-vindo à Babycare</h1>
            <p>
              Acesse sua plataforma de gestão e acompanhe a operação do seu estoque com mais
              clareza.
            </p>
          </div>

          <form id="loginForm" className="login-form" noValidate onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor="email">E-mail</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="seuemail@babycare.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="senha">Senha</label>
              <div className="password-wrapper">
                <input
                  id="senha"
                  name="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  required
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                />
                <button
                  id="togglePassword"
                  className="password-toggle"
                  type="button"
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrarSenha}
                  onClick={() => setMostrarSenha((visivel) => !visivel)}
                >
                  <svg
                    className="password-icon"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    aria-hidden="true"
                  >
                    <path d="M2.5 12s3.2-6 9.5-6 9.5 6 9.5 6-3.2 6-9.5 6-9.5-6-9.5-6Z" />
                    <circle cx="12" cy="12" r="2.5" />
                    {mostrarSenha && <path d="m4 4 16 16" />}
                  </svg>
                </button>
              </div>
            </div>

            <div className="form-options">
              <label className="remember-option" htmlFor="lembrar">
                <input
                  id="lembrar"
                  name="lembrar"
                  type="checkbox"
                  checked={lembrar}
                  onChange={(event) => setLembrar(event.target.checked)}
                />
                <span>Lembrar de mim</span>
              </label>
              <button
                id="forgotPassword"
                className="forgot-password-link"
                type="button"
                onClick={handleForgotPassword}
              >
                Esqueceu sua senha?
              </button>
            </div>

            <button id="loginButton" className="primary-button" type="submit" disabled={carregando}>
              <span className={carregando ? 'button-loading-visible' : 'button-text'}>
                {carregando ? 'ENTRANDO...' : 'ENTRAR'}
              </span>
            </button>

            <p className={`form-message ${mensagem.type}`} role="status" aria-live="polite">
              {mensagem.text}
            </p>
          </form>

          <p className="access-request">
            Ainda não possui uma conta?{' '}
            <button
              id="requestAccess"
              className="request-access-link"
              type="button"
              onClick={() =>
                setMensagem({
                  text: 'Entre em contato com o administrador para solicitar acesso.',
                  type: 'success',
                })
              }
            >
              Solicite acesso
            </button>
          </p>
        </div>
      </motion.section>

    </main>
  );
}

export default LoginPage;

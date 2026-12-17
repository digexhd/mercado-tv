import { type FormEvent, useState } from "react";
import { entrar } from "../data/api";

export default function Login() {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(await entrar(email.trim(), senha));
    setEnviando(false);
  }

  return (
    <div className="login">
      <form className="login-caixa" onSubmit={enviar}>
        <div className="marca escura">
          <span className="marca-icone">📺</span>
          <div>
            <strong>Mercado TV</strong>
            <small>Painel de ofertas</small>
          </div>
        </div>
        <label className="campo">
          <span>Usuário</span>
          <input id="login-email" type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label className="campo">
          <span>Senha</span>
          <input id="login-senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </label>
        {erro && <p className="dica erro">{erro}</p>}
        <button className="btn-principal" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}

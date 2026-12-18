import { type FormEvent, useState } from "react";
import { entrar } from "../data/api";
import { NOME_SISTEMA } from "../ui/marca";

export default function Login() {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(await entrar(usuario.trim(), senha));
    setEnviando(false);
  }

  return (
    <div className="login">
      <section className="login-lado">
        <form className="login-caixa" onSubmit={enviar}>
          <div className="marca escura">
            <span className="marca-logo"><img src="carrinho.png" alt="" /></span>
            <div>
              <strong>{NOME_SISTEMA}</strong>
              <small>Painel de ofertas</small>
            </div>
          </div>
          <div>
            <h1>Entrar</h1>
            <p className="subtitulo">Use o usuário e a senha do mercado.</p>
          </div>
          <label className="campo">
            <span>Usuário</span>
            <input id="login-email" type="text" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={usuario} onChange={(e) => setUsuario(e.target.value)} required />
          </label>
          <label className="campo">
            <span>Senha</span>
            <input id="login-senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
          </label>
          {erro && <p className="dica erro">{erro}</p>}
          <button className="btn-principal largo" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</button>
        </form>
      </section>
      <section className="login-arte" aria-hidden="true">
        <div className="login-arte-conteudo">
          <img src="carrinho.png" alt="" />
          <h2>Ofertas na TV, no feed e no story.</h2>
          <p>Crie a promoção uma vez e use em todo lugar.</p>
        </div>
      </section>
    </div>
  );
}

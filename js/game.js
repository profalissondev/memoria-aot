import { firebaseConfigurado, salvarPontuacao, buscarTop10 } from "./firebase.js";

const TOTAL_PARES = 8;
const IMAGENS = Array.from({ length: TOTAL_PARES }, (_, i) => `img/${i + 1}.jpg`);
const VERSO = "img/verso.jpg";
const ATRASO_DESVIRAR = 900; // ms

// ---------- Elementos ----------
const tabuleiroEl = document.getElementById("tabuleiro");
const jogadasEl = document.getElementById("jogadas");
const tempoEl = document.getElementById("tempo");
const btnReiniciar = document.getElementById("btn-reiniciar");
const rankingCorpo = document.getElementById("ranking-corpo");

const modal = document.getElementById("modal");
const modalResumo = document.getElementById("modal-resumo");
const formNome = document.getElementById("form-nome");
const inputNome = document.getElementById("input-nome");
const modalErro = document.getElementById("modal-erro");
const btnSalvar = document.getElementById("btn-salvar");
const btnPular = document.getElementById("btn-pular");

// ---------- Estado ----------
let primeira = null;
let segunda = null;
let bloqueado = false;
let jogadas = 0;
let paresEncontrados = 0;
let segundos = 0;
let intervalo = null;
let iniciado = false;

// ---------- Utilidades ----------
function embaralhar(lista) {
  const arr = [...lista];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function formatarTempo(total) {
  const m = String(Math.floor(total / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${m}:${s}`;
}

// ---------- Cronômetro ----------
function iniciarCronometro() {
  if (iniciado) return;
  iniciado = true;
  intervalo = setInterval(() => {
    segundos++;
    tempoEl.textContent = formatarTempo(segundos);
  }, 1000);
}

function pararCronometro() {
  clearInterval(intervalo);
  intervalo = null;
}

// ---------- Tabuleiro ----------
function criarCarta(src, indice) {
  const carta = document.createElement("button");
  carta.type = "button";
  carta.className = "carta";
  carta.dataset.imagem = src;
  carta.setAttribute("aria-label", `Carta ${indice + 1}`);

  carta.innerHTML = `
    <div class="carta-inner">
      <div class="face face-verso"><img src="${VERSO}" alt=""></div>
      <div class="face face-frente"><img src="${src}" alt=""></div>
    </div>`;

  carta.addEventListener("click", () => virarCarta(carta));
  return carta;
}

function montarTabuleiro() {
  tabuleiroEl.innerHTML = "";
  const cartas = embaralhar([...IMAGENS, ...IMAGENS]);
  cartas.forEach((src, i) => tabuleiroEl.appendChild(criarCarta(src, i)));
}

function virarCarta(carta) {
  if (bloqueado) return;
  if (carta === primeira) return;
  if (carta.classList.contains("encontrada")) return;

  iniciarCronometro();
  carta.classList.add("virada");

  if (!primeira) {
    primeira = carta;
    return;
  }

  segunda = carta;
  jogadas++;
  jogadasEl.textContent = jogadas;
  verificarPar();
}

function verificarPar() {
  const ehPar = primeira.dataset.imagem === segunda.dataset.imagem;

  if (ehPar) {
    primeira.classList.add("encontrada");
    segunda.classList.add("encontrada");
    primeira.disabled = true;
    segunda.disabled = true;
    paresEncontrados++;
    limparSelecao();

    if (paresEncontrados === TOTAL_PARES) {
      finalizarJogo();
    }
    return;
  }

  bloqueado = true;
  setTimeout(() => {
    primeira.classList.remove("virada");
    segunda.classList.remove("virada");
    limparSelecao();
  }, ATRASO_DESVIRAR);
}

function limparSelecao() {
  primeira = null;
  segunda = null;
  bloqueado = false;
}

// ---------- Fim de jogo / modal ----------
function finalizarJogo() {
  pararCronometro();
  setTimeout(abrirModal, 700);
}

function abrirModal() {
  modalResumo.textContent = `Você encontrou todos os pares em ${formatarTempo(segundos)} com ${jogadas} jogadas.`;
  modalErro.hidden = true;
  btnSalvar.disabled = false;
  btnSalvar.textContent = "Salvar pontuação";
  inputNome.value = "";
  modal.hidden = false;
  inputNome.focus();
}

function fecharModal() {
  modal.hidden = true;
}

function mostrarErro(msg) {
  modalErro.textContent = msg;
  modalErro.hidden = false;
}

formNome.addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = inputNome.value.trim();

  if (nome.length < 1 || nome.length > 20) {
    mostrarErro("O nome deve ter entre 1 e 20 caracteres.");
    return;
  }
  if (!firebaseConfigurado) {
    mostrarErro("Ranking indisponível: Firebase ainda não configurado.");
    return;
  }

  btnSalvar.disabled = true;
  btnSalvar.textContent = "Salvando…";
  try {
    await salvarPontuacao(nome, jogadas, segundos);
    fecharModal();
    await carregarRanking();
  } catch (err) {
    console.error(err);
    mostrarErro("Não foi possível salvar. Tente novamente.");
    btnSalvar.disabled = false;
    btnSalvar.textContent = "Salvar pontuação";
  }
});

btnPular.addEventListener("click", fecharModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modal.hidden) fecharModal();
});

// ---------- Ranking ----------
function mensagemRanking(texto) {
  rankingCorpo.innerHTML = "";
  const tr = document.createElement("tr");
  const td = document.createElement("td");
  td.colSpan = 4;
  td.className = "ranking-msg";
  td.textContent = texto;
  tr.appendChild(td);
  rankingCorpo.appendChild(tr);
}

async function carregarRanking() {
  if (!firebaseConfigurado) {
    mensagemRanking("Configure o Firebase para ver o ranking.");
    return;
  }

  try {
    const lista = await buscarTop10();
    if (lista.length === 0) {
      mensagemRanking("Nenhuma pontuação ainda. Seja o primeiro!");
      return;
    }

    rankingCorpo.innerHTML = "";
    lista.forEach((item, i) => {
      const tr = document.createElement("tr");
      [i + 1, item.nome, formatarTempo(item.tempo), item.jogadas].forEach((valor) => {
        const td = document.createElement("td");
        td.textContent = valor; // textContent evita injeção de HTML
        tr.appendChild(td);
      });
      rankingCorpo.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    mensagemRanking("Erro ao carregar o ranking.");
  }
}

// ---------- Reiniciar ----------
function reiniciar() {
  pararCronometro();
  primeira = null;
  segunda = null;
  bloqueado = false;
  jogadas = 0;
  paresEncontrados = 0;
  segundos = 0;
  iniciado = false;
  jogadasEl.textContent = "0";
  tempoEl.textContent = "00:00";
  fecharModal();
  montarTabuleiro();
}

btnReiniciar.addEventListener("click", reiniciar);

// ---------- Início ----------
reiniciar();
carregarRanking();

"use strict";

/* Harness mínimo de DOM/jQuery para testes de comportamento dos módulos.
   Não pretende ser uma implementação completa: cobre apenas as operações
   usadas pelos módulos do frontend nos testes do Bloco 6. */

function criarDeferred() {
  let estado = "pendente";
  let valor;
  const feitos = [];
  const falhados = [];
  const sempre = [];

  const promessa = {
    done(cb) {
      if (typeof cb !== "function") return promessa;
      if (estado === "resolvido") cb(valor);
      else if (estado === "pendente") feitos.push(cb);
      return promessa;
    },
    fail(cb) {
      if (typeof cb !== "function") return promessa;
      if (estado === "rejeitado") cb(valor);
      else if (estado === "pendente") falhados.push(cb);
      return promessa;
    },
    always(cb) {
      if (typeof cb !== "function") return promessa;
      if (estado !== "pendente") cb(valor);
      else sempre.push(cb);
      return promessa;
    },
    then(onOk, onErr) {
      const seguinte = criarDeferred();
      promessa.done((resultado) => {
        if (typeof onOk !== "function") {
          seguinte.resolve(resultado);
          return;
        }
        try {
          const devolvido = onOk(resultado);
          if (devolvido && typeof devolvido.done === "function" &&
              typeof devolvido.fail === "function") {
            devolvido.done((final) => seguinte.resolve(final))
              .fail((erro) => seguinte.reject(erro));
          } else {
            seguinte.resolve(devolvido);
          }
        } catch (erro) {
          seguinte.reject(erro);
        }
      });
      promessa.fail((erro) => {
        if (typeof onErr !== "function") {
          seguinte.reject(erro);
          return;
        }
        try {
          seguinte.resolve(onErr(erro));
        } catch (falha) {
          seguinte.reject(falha);
        }
      });
      return seguinte.promise();
    },
    state() {
      return estado;
    }
  };

  const diferido = {
    resolve(resultado) {
      if (estado !== "pendente") return diferido;
      estado = "resolvido";
      valor = resultado;
      feitos.slice().forEach((cb) => cb(valor));
      sempre.slice().forEach((cb) => cb(valor));
      return diferido;
    },
    reject(erro) {
      if (estado !== "pendente") return diferido;
      estado = "rejeitado";
      valor = erro;
      falhados.slice().forEach((cb) => cb(valor));
      sempre.slice().forEach((cb) => cb(valor));
      return diferido;
    },
    promise() { return promessa; },
    done: promessa.done,
    fail: promessa.fail,
    always: promessa.always,
    then: promessa.then
  };
  return diferido;
}

function criarJQuery() {
  const documento = {
    nodeType: 9,
    _on: {},
    _raiz: [],
    activeElement: null,
    addEventListener() {},
    removeEventListener() {}
  };
  documento.ownerDocument = documento;

  function criarTexto(texto) {
    return { nodeType: 3, _texto: String(texto) };
  }

  function criarElemento(tag, attrs) {
    const no = {
      nodeType: 1,
      tag: String(tag || "div").toLowerCase(),
      attrs: {},
      children: [],
      parent: null,
      value: "",
      selected: false,
      style: {},
      _texto: null,
      _html: null,
      _data: {},
      _on: {},
      scrollTop: 0,
      files: []
    };
    Object.keys(attrs || {}).forEach((nome) => {
      no.attrs[nome] = attrs[nome] === undefined ? "" : String(attrs[nome]);
    });
    no.ownerDocument = documento;
    return no;
  }

  function textoDoNo(no) {
    if (!no) return "";
    if (no.nodeType === 3) return String(no._texto || "");
    if (no.nodeType === 9) return no._raiz.map(textoDoNo).join("");
    if (no._texto !== null && no._texto !== undefined) return String(no._texto);
    const proprio = no._html ? String(no._html).replace(/<[^>]*>/g, "") : "";
    return proprio + (no.children || []).map(textoDoNo).join("");
  }

  function extrairTextoHtml(html) {
    return String(html || "").replace(/<[^>]*>/g, "");
  }

  function analisarHtml(html) {
    const texto = String(html).trim();
    const match = /^<\s*([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/.exec(texto);
    if (!match) return criarTexto(extrairTextoHtml(texto));
    const no = criarElemento(match[1]);
    const attrs = match[2] || "";
    const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
    let m;
    while ((m = re.exec(attrs))) {
      no.attrs[m[1]] = m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]);
    }
    if (attrs.trim() === "/" || attrs.trim() === "") {
      /* etiqueta de abertura simples */
    }
    if (/<\/[a-zA-Z]/.test(texto)) {
      no._html = texto;
      no._texto = extrairTextoHtml(texto);
    }
    return no;
  }

  function valorAtributo(no, nome) {
    if (!no || no.nodeType !== 1) return undefined;
    if (Object.prototype.hasOwnProperty.call(no.attrs, nome)) return no.attrs[nome];
    return undefined;
  }

  function temAtributo(no, nome) {
    return no && no.nodeType === 1 &&
      Object.prototype.hasOwnProperty.call(no.attrs, nome);
  }

  function classesDe(no) {
    const valor = valorAtributo(no, "class");
    return valor ? String(valor).split(/\s+/).filter(Boolean) : [];
  }

  function definirClasses(no, classes) {
    const unicas = [];
    classes.forEach((c) => { if (c && unicas.indexOf(c) === -1) unicas.push(c); });
    if (unicas.length) no.attrs.class = unicas.join(" ");
    else delete no.attrs.class;
  }

  function hasClass(no, classe) {
    return classesDe(no).indexOf(classe) !== -1;
  }

  function addClass(no, nomes) {
    const atuais = classesDe(no);
    String(nomes || "").split(/\s+/).filter(Boolean).forEach((c) => {
      if (atuais.indexOf(c) === -1) atuais.push(c);
    });
    definirClasses(no, atuais);
  }

  function removeClass(no, nomes) {
    const remover = String(nomes || "").split(/\s+/).filter(Boolean);
    definirClasses(no, classesDe(no).filter((c) => remover.indexOf(c) === -1));
  }

  function camelParaDash(nome) {
    if (nome.indexOf("data-") === 0) return nome;
    return "data-" + String(nome).replace(/[A-Z]/g, (letra) => "-" + letra.toLowerCase());
  }

  function selecionarElementos(raiz) {
    const lista = [];
    function visitar(no) {
      if (!no) return;
      (no.children || []).forEach((filho) => {
        if (filho.nodeType === 1) {
          lista.push(filho);
          visitar(filho);
        }
      });
    }
    if (raiz.nodeType === 9) {
      raiz._raiz.forEach((no) => {
        if (no.nodeType === 1) lista.push(no);
        visitar(no);
      });
    } else {
      visitar(raiz);
    }
    return lista;
  }

  function dividePorVirgula(seletor) {
    const partes = [];
    let actual = "";
    let profundidade = 0;
    for (let i = 0; i < seletor.length; i += 1) {
      const ch = seletor[i];
      if (ch === "[" || ch === "(") profundidade += 1;
      if (ch === "]" || ch === ")") profundidade -= 1;
      if (ch === "," && profundidade === 0) {
        partes.push(actual.trim());
        actual = "";
      } else {
        actual += ch;
      }
    }
    if (actual.trim()) partes.push(actual.trim());
    return partes;
  }

  function combinar(seletor) {
    const partes = [];
    const combinadores = [];
    const tokens = String(seletor).trim().replace(/\s*>\s*/g, " > ").split(/\s+/).filter(Boolean);
    let pendente = " ";
    tokens.forEach((token) => {
      if (token === ">") {
        pendente = ">";
        return;
      }
      partes.push(token);
      combinadores.push(pendente);
      pendente = " ";
    });
    return { partes, combinadores };
  }

  function correspondeSimples(no, simples) {
    if (!no || no.nodeType !== 1) return false;
    let resto = simples.trim();
    const pseudoNot = /:not\(([^)]*)\)/.exec(resto);
    if (pseudoNot) {
      if (correspondeSimples(no, pseudoNot[1])) return false;
      resto = resto.replace(pseudoNot[0], "");
    }
    if (/:selected/.test(resto)) {
      if (!no.selected) return false;
      resto = resto.replace(/:selected/g, "");
    }
    const tag = /^([a-zA-Z][a-zA-Z0-9-]*)/.exec(resto);
    if (tag) {
      if (no.tag !== tag[1].toLowerCase()) return false;
      resto = resto.slice(tag[0].length);
    }
    const reAtributo = /\[\s*([^\s=~\]]+)\s*(?:([~^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\s*\]/g;
    let m;
    while ((m = reAtributo.exec(resto))) {
      const nome = m[1];
      if (!temAtributo(no, nome)) return false;
      if (m[2]) {
        const esperado = m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : m[5]);
        const valor = String(valorAtributo(no, nome));
        if (m[2] === "=" && valor !== esperado) return false;
        if (m[2] === "^=" && valor.indexOf(esperado) !== 0) return false;
        if (m[2] === "$=" && valor.slice(-esperado.length) !== esperado) return false;
        if (m[2] === "*=" && valor.indexOf(esperado) === -1) return false;
        if (m[2] === "~=" && valor.split(/\s+/).indexOf(esperado) === -1) return false;
      }
    }
    resto = resto.replace(reAtributo, "");
    const reClasse = /\.([a-zA-Z0-9_-]+)/g;
    while ((m = reClasse.exec(resto))) {
      if (!hasClass(no, m[1])) return false;
    }
    resto = resto.replace(reClasse, "");
    const reId = /#([a-zA-Z0-9_-]+)/g;
    while ((m = reId.exec(resto))) {
      if (valorAtributo(no, "id") !== m[1]) return false;
    }
    resto = resto.replace(reId, "").trim();
    return resto === "";
  }

  function correspondeComplexo(no, complexo) {
    const { partes, combinadores } = complexo;
    if (!partes.length || !correspondeSimples(no, partes[partes.length - 1])) return false;
    let actual = no;
    for (let i = partes.length - 2; i >= 0; i -= 1) {
      const combinador = combinadores[i + 1];
      if (combinador === ">") {
        actual = actual.parent;
        if (!actual || !correspondeSimples(actual, partes[i])) return false;
      } else {
        let ascendente = actual.parent;
        while (ascendente && !correspondeSimples(ascendente, partes[i])) {
          ascendente = ascendente.parent;
        }
        if (!ascendente) return false;
        actual = ascendente;
      }
    }
    return true;
  }

  function correspondeSeletor(no, seletor) {
    return dividePorVirgula(String(seletor)).some((parte) =>
      correspondeComplexo(no, combinar(parte)));
  }

  function criarSelecao(itens) {
    const lista = (itens || []).filter((item) => item !== null && item !== undefined);

    function emCada(fn) {
      lista.forEach((item, indice) => fn.call(item, indice, item));
      return selecao;
    }

    const selecao = {
      length: lista.length,
      get(i) { return lista[i]; },
      each: emCada,
      first() { return criarSelecao(lista.slice(0, 1)); },
      eq(i) { return criarSelecao(i < 0 ? [lista[lista.length + i]] : [lista[i]]); },
      slice(a, b) { return criarSelecao(lista.slice(a, b)); },
      text(valor) {
        if (valor === undefined) return lista.length ? textoDoNo(lista[0]) : "";
        lista.forEach((no) => {
          if (no.nodeType === 1) {
            no.children = [];
            no._html = null;
            no._texto = String(valor);
          }
        });
        return selecao;
      },
      html(valor) {
        if (valor === undefined) {
          if (!lista.length) return "";
          const no = lista[0];
          if (no._html !== null && no._html !== undefined) return String(no._html);
          return textoDoNo(no);
        }
        lista.forEach((no) => {
          if (no.nodeType === 1) {
            no.children = [];
            no._texto = null;
            no._html = String(valor);
          }
        });
        return selecao;
      },
      attr(nome, valor) {
        if (nome && typeof nome === "object") {
          Object.keys(nome).forEach((chave) => selecao.attr(chave, nome[chave]));
          return selecao;
        }
        if (valor === undefined) return lista.length ? valorAtributo(lista[0], nome) : undefined;
        lista.forEach((no) => {
          if (no.nodeType !== 1) return;
          if (valor === null) delete no.attrs[nome];
          else no.attrs[nome] = String(valor);
        });
        return selecao;
      },
      removeAttr(nome) {
        lista.forEach((no) => {
          if (no.nodeType === 1) delete no.attrs[nome];
        });
        return selecao;
      },
      data(chave, valor) {
        const atributo = camelParaDash(chave);
        if (valor !== undefined) {
          lista.forEach((no) => {
            if (no.nodeType !== 1) return;
            no._data[chave] = valor;
            no.attrs[atributo] = String(valor);
          });
          return selecao;
        }
        if (!lista.length || lista[0].nodeType !== 1) return undefined;
        const no = lista[0];
        if (Object.prototype.hasOwnProperty.call(no._data, chave)) return no._data[chave];
        return valorAtributo(no, atributo);
      },
      removeData(chave) {
        lista.forEach((no) => {
          if (no.nodeType === 1) delete no._data[chave];
        });
        return selecao;
      },
      prop(nome, valor) {
        if (valor === undefined) {
          if (!lista.length || lista[0].nodeType !== 1) return undefined;
          const no = lista[0];
          if (nome === "hidden" || nome === "disabled") return temAtributo(no, nome);
          if (Object.prototype.hasOwnProperty.call(no, nome)) return no[nome];
          return Boolean(valorAtributo(no, nome));
        }
        lista.forEach((no) => {
          if (no.nodeType !== 1) return;
          if (nome === "hidden" || nome === "disabled") {
            if (valor) no.attrs[nome] = "";
            else delete no.attrs[nome];
          } else {
            no[nome] = valor;
          }
        });
        return selecao;
      },
      addClass(nomes) {
        lista.forEach((no) => { if (no.nodeType === 1) addClass(no, nomes); });
        return selecao;
      },
      removeClass(nomes) {
        lista.forEach((no) => { if (no.nodeType === 1) removeClass(no, nomes); });
        return selecao;
      },
      toggleClass(nomes, forcar) {
        lista.forEach((no) => {
          if (no.nodeType !== 1) return;
          const adicionar = forcar === undefined ? !hasClass(no, nomes) : Boolean(forcar);
          if (adicionar) addClass(no, nomes);
          else removeClass(no, nomes);
        });
        return selecao;
      },
      hasClass(classe) {
        return lista.some((no) => no.nodeType === 1 && hasClass(no, classe));
      },
      is(seletor) {
        return lista.some((no) => correspondeSeletor(no, seletor));
      },
      find(seletor) {
        const encontrados = [];
        lista.forEach((no) => {
          selecionarElementos(no).forEach((descendente) => {
            if (encontrados.indexOf(descendente) === -1 &&
                correspondeSeletor(descendente, seletor)) {
              encontrados.push(descendente);
            }
          });
        });
        return criarSelecao(encontrados);
      },
      filter(criterio) {
        if (typeof criterio === "function") {
          return criarSelecao(lista.filter((item, indice) =>
            criterio.call(item, indice, item)));
        }
        return criarSelecao(lista.filter((no) =>
          no.nodeType === 1 && correspondeSeletor(no, criterio)));
      },
      not(seletor) {
        return criarSelecao(lista.filter((no) =>
          !(no.nodeType === 1 && correspondeSeletor(no, seletor))));
      },
      closest(seletor) {
        for (let i = 0; i < lista.length; i += 1) {
          let actual = lista[i];
          while (actual && actual.nodeType === 1) {
            if (correspondeSeletor(actual, seletor)) return criarSelecao([actual]);
            actual = actual.parent;
          }
        }
        return criarSelecao([]);
      },
      val(valor) {
        if (valor === undefined) {
          if (!lista.length || lista[0].nodeType !== 1) return undefined;
          const no = lista[0];
          if (no.value !== "" && no.value !== undefined) return no.value;
          return valorAtributo(no, "value") || "";
        }
        lista.forEach((no) => {
          if (no.nodeType !== 1) return;
          no.value = String(valor);
          no.attrs.value = String(valor);
          if (no.tag === "select") {
            selecionarElementos(no).forEach((option) => {
              if (option.tag === "option") {
                option.selected = String(valorAtributo(option, "value") || "") === String(valor);
              }
            });
          }
        });
        return selecao;
      },
      css(nome, valor) {
        if (nome && typeof nome === "object") {
          lista.forEach((no) => {
            if (no.nodeType !== 1) return;
            Object.keys(nome).forEach((chave) => { no.style[chave] = nome[chave]; });
          });
          return selecao;
        }
        if (valor === undefined) {
          return lista.length && lista[0].style ? lista[0].style[nome] : undefined;
        }
        lista.forEach((no) => {
          if (no.nodeType === 1) no.style[nome] = valor;
        });
        return selecao;
      },
      scrollTop(valor) {
        if (valor === undefined) {
          return lista.length && lista[0].nodeType === 1 ? (lista[0].scrollTop || 0) : 0;
        }
        lista.forEach((no) => { if (no.nodeType === 1) no.scrollTop = Number(valor) || 0; });
        return selecao;
      },
      append(...argumentos) {
        lista.forEach((alvo) => {
          if (alvo.nodeType !== 1) return;
          argumentos.forEach((arg) => {
            let nos;
            if (typeof arg === "string") nos = [analisarHtml(arg)];
            else if (arg && arg._selecao) nos = arg._itens.slice();
            else if (arg && (arg.nodeType === 1 || arg.nodeType === 3)) nos = [arg];
            else nos = [];
            nos.forEach((filho) => {
              if (filho.nodeType === 1) {
                if (filho.parent) {
                  const irmaos = filho.parent.children;
                  const pos = irmaos.indexOf(filho);
                  if (pos !== -1) irmaos.splice(pos, 1);
                }
                filho.parent = alvo;
              }
              alvo.children.push(filho);
            });
          });
        });
        return selecao;
      },
      prepend(...argumentos) {
        lista.forEach((alvo) => {
          if (alvo.nodeType !== 1) return;
          const antes = [];
          argumentos.forEach((arg) => {
            const nos = typeof arg === "string" ? [analisarHtml(arg)] :
              (arg && arg._selecao ? arg._itens.slice() : [arg]);
            nos.forEach((filho) => {
              if (filho && filho.nodeType === 1) filho.parent = alvo;
              if (filho) antes.push(filho);
            });
          });
          alvo.children = antes.concat(alvo.children || []);
        });
        return selecao;
      },
      appendTo(destino) {
        const $destino = destino && destino._selecao ? destino : jQuery(destino);
        $destino.append(selecao);
        return selecao;
      },
      before(...argumentos) {
        lista.forEach((item) => {
          const pai = item.parent;
          if (!pai || pai.nodeType !== 1) return;
          const pos = pai.children.indexOf(item);
          const novos = [];
          argumentos.forEach((arg) => {
            const nos = typeof arg === "string" ? [analisarHtml(arg)] :
              (arg && arg._selecao ? arg._itens.slice() : [arg]);
            nos.forEach((no) => {
              if (no && no.nodeType === 1) no.parent = pai;
              if (no) novos.push(no);
            });
          });
          pai.children.splice(pos === -1 ? pai.children.length : pos, 0, ...novos);
        });
        return selecao;
      },
      after(...argumentos) {
        lista.forEach((item) => {
          const pai = item.parent;
          if (!pai || pai.nodeType !== 1) return;
          const pos = pai.children.indexOf(item);
          const novos = argumentos.map((arg) =>
            typeof arg === "string" ? analisarHtml(arg) : arg);
          novos.forEach((no) => { if (no && no.nodeType === 1) no.parent = pai; });
          pai.children.splice(pos === -1 ? pai.children.length : pos + 1, 0, ...novos);
        });
        return selecao;
      },
      remove() {
        lista.forEach((no) => {
          if (!no.parent) return;
          const pos = no.parent.children.indexOf(no);
          if (pos !== -1) no.parent.children.splice(pos, 1);
          no.parent = null;
        });
        return selecao;
      },
      empty() {
        lista.forEach((no) => {
          if (no.nodeType !== 1) return;
          no.children.forEach((filho) => { filho.parent = null; });
          no.children = [];
          no._texto = null;
          no._html = null;
        });
        return selecao;
      },
      on(eventos, seletor, fn) {
        const funcao = typeof seletor === "function" ? seletor : fn;
        const delegado = typeof seletor === "string" ? seletor : null;
        String(eventos).split(/\s+/).filter(Boolean).forEach((eventoCompleto) => {
          const evento = eventoCompleto.split(".")[0];
          lista.forEach((no) => {
            if (!no) return;
            if (no.nodeType === 9) {
              if (!no._on[evento]) no._on[evento] = [];
              no._on[evento].push({ seletor: delegado, fn: funcao });
            } else {
              if (!no._on) no._on = {};
              if (!no._on[evento]) no._on[evento] = [];
              no._on[evento].push({ fn: funcao });
            }
          });
        });
        return selecao;
      },
      off(eventos) {
        String(eventos || "").split(/\s+/).filter(Boolean).forEach((eventoCompleto) => {
          const evento = eventoCompleto.split(".")[0];
          lista.forEach((no) => {
            if (no && no._on) delete no._on[evento];
            if (no && no.nodeType === 9) {
              if (!eventoCompleto.includes(".")) delete no._on[evento];
            }
          });
        });
        return selecao;
      },
      trigger(eventoCompleto, args) {
        const evento = String(eventoCompleto).split(".")[0];
        const extra = args || [];
        const evt = {
          type: evento,
          target: lista[0] || null,
          preventDefault() {},
          stopPropagation() {}
        };
        lista.forEach((no) => {
          if (!no || no.nodeType === 9) return;
          const directos = (no._on && no._on[evento]) || [];
          directos.forEach((registo) => {
            if (registo.seletor) return;
            registo.fn.apply(no, [evt].concat(extra));
          });
          let ascendente = no.parent;
          while (ascendente) {
            const delegados = (ascendente._on && ascendente._on[evento]) || [];
            delegados.forEach((registo) => {
              if (!registo.seletor) return;
              const alvo = no.nodeType === 1 ? no : null;
              if (alvo && correspondeSeletor(alvo, registo.seletor)) {
                registo.fn.apply(alvo, [evt].concat(extra));
              }
            });
            ascendente = ascendente.parent;
          }
        });
        const delegadosDoc = (documento._on[evento] || []);
        delegadosDoc.forEach((registo) => {
          if (!registo.seletor) {
            registo.fn.apply(documento, [evt].concat(extra));
            return;
          }
          if (lista.length && lista[0].nodeType === 9) return;
          const alvo = lista.find((no) => no.nodeType === 1 &&
            correspondeSeletor(no, registo.seletor));
          if (alvo) registo.fn.apply(alvo, [evt].concat(extra));
        });
        if (evento === "focus") documento.activeElement = lista[0] || null;
        return selecao;
      },
      focus() {
        documento.activeElement = lista[0] || null;
        return selecao;
      },
      parent() {
        return criarSelecao(lista.map((no) => no.parent).filter(Boolean));
      },
      children(seletor) {
        const resultado = [];
        lista.forEach((no) => {
          (no.children || []).forEach((filho) => {
            if (filho.nodeType === 1 &&
                (!seletor || correspondeSeletor(filho, seletor))) {
              resultado.push(filho);
            }
          });
        });
        return criarSelecao(resultado);
      },
      clone() {
        return criarSelecao(lista.slice());
      },
      show() { return selecao; },
      hide() { return selecao; },
      fadeOut() { return selecao; },
      _selecao: true,
      _itens: lista
    };
    lista.forEach((item, indice) => { selecao[indice] = item; });
    return selecao;
  }

  function jQuery(alvo) {
    if (alvo === undefined || alvo === null) return criarSelecao([]);
    if (typeof alvo === "string") {
      const texto = alvo.trim();
      if (texto.charAt(0) === "<") {
        const nos = [];
        const fragmentos = texto.match(/<[^>]+>[^<]*(?:<\/[^>]+>)?/g) || [texto];
        if (fragmentos.length > 1 && /^<\s*[a-zA-Z]+[^>]*>\s*<[a-zA-Z]/.test(texto) &&
            /<\/[a-zA-Z]+\s*>\s*$/.test(texto)) {
          const raiz = analisarHtml(texto);
          nos.push(raiz);
        } else {
          nos.push(analisarHtml(texto));
        }
        return criarSelecao(nos);
      }
      return criarSelecao(selecionarElementos(documento).filter((no) =>
        correspondeSeletor(no, texto)));
    }
    if (alvo.nodeType === 1 || alvo.nodeType === 3) return criarSelecao([alvo]);
    if (alvo.nodeType === 9) return criarSelecao([alvo]);
    if (alvo._selecao) return alvo;
    if (Array.isArray(alvo)) return criarSelecao(alvo);
    return criarSelecao([alvo]);
  }

  jQuery.Deferred = criarDeferred;
  jQuery.isArray = Array.isArray;
  jQuery.map = function (lista, fn) {
    const resultado = [];
    if (lista && typeof lista === "object" && !Array.isArray(lista)) {
      Object.keys(lista).forEach((chave) => {
        const valor = fn(lista[chave], chave);
        if (valor !== null && valor !== undefined) {
          if (Array.isArray(valor)) resultado.push(...valor);
          else resultado.push(valor);
        }
      });
      return resultado;
    }
    (lista || []).forEach((item, indice) => {
      const valor = fn(item, indice);
      if (valor !== null && valor !== undefined) {
        if (Array.isArray(valor)) resultado.push(...valor);
        else resultado.push(valor);
      }
    });
    return resultado;
  };
  jQuery.each = function (lista, fn) {
    if (lista === null || lista === undefined) return lista;
    if (Array.isArray(lista)) {
      lista.forEach((item, indice) => { if (fn(indice, item) === false) return; });
    } else if (typeof lista === "object") {
      Object.keys(lista).forEach((chave) => { fn(chave, lista[chave]); });
    }
    return lista;
  };
  jQuery.grep = function (lista, fn, inverter) {
    return (lista || []).filter((item, indice) => {
      const ok = Boolean(fn(item, indice));
      return inverter ? !ok : ok;
    });
  };
  jQuery.extend = function (alvo) {
    const destino = alvo || {};
    for (let i = 1; i < arguments.length; i += 1) {
      const fonte = arguments[i] || {};
      Object.keys(fonte).forEach((chave) => { destino[chave] = fonte[chave]; });
    }
    return destino;
  };
  jQuery.inArray = function (item, lista) {
    return (lista || []).indexOf(item);
  };
  jQuery.trim = function (texto) {
    return texto === null || texto === undefined ? "" : String(texto).trim();
  };
  jQuery.ajax = function () {
    throw new Error("jQuery.ajax não configurado neste teste");
  };

  documento.createElement = function (tag) { return criarElemento(tag); };
  documento.createTextNode = function (texto) { return criarTexto(texto); };
  documento.querySelectorAll = function (seletor) {
    return selecionarElementos(documento).filter((no) => correspondeSeletor(no, seletor));
  };

  function criarApp() {
    const app = criarElemento("div", { id: "app" });
    documento._raiz = [app];
    return app;
  }

  function criarNo(tag, attrs, pai) {
    const no = criarElemento(tag, attrs);
    const alvo = pai || documento._raiz[0];
    if (alvo) {
      no.parent = alvo;
      alvo.children.push(no);
    } else {
      documento._raiz.push(no);
    }
    return no;
  }

  if (!documento._raiz.length) criarApp();

  return { jQuery, documento, criarNo, criarApp, criarElemento, criarSelecao, criarTexto };
}

function criarAmbiente() {
  const dom = criarJQuery();
  const win = {
    document: dom.documento,
    location: { hash: "", pathname: "/app/index.html", search: "", replace() {} },
    history: { replaceState() {}, state: null },
    navigator: {},
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    scrollTo() {},
    scrollX: 0,
    scrollY: 0
  };
  win.window = win;
  const sandbox = {
    window: win,
    document: dom.documento,
    jQuery: dom.jQuery,
    $: dom.jQuery,
    console,
    setTimeout,
    clearTimeout,
    navigator: win.navigator
  };
  dom.documento.defaultView = win;
  return { dom, win, sandbox, jQuery: dom.jQuery, documento: dom.documento };
}

function carregar(ambiente, relativo, opcoes) {
  const fs = require("node:fs");
  const path = require("node:path");
  const vm = require("node:vm");
  const raiz = path.join(__dirname, "..");
  const ficheiro = path.join(raiz, relativo);
  vm.runInNewContext(fs.readFileSync(ficheiro, "utf8"), ambiente.sandbox, {
    filename: relativo
  });
  if (opcoes && opcoes.devolver !== false) return ambiente.win;
  return ambiente.win;
}

module.exports = { criarJQuery, criarAmbiente, carregar, criarDeferred };

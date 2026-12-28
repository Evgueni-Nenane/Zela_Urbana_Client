/* Zela Urbana · estado base da aplicação
   Catálogo de estados, categorias de reserva e contexto do shell (app, base,
   rota inicial). Os módulos seguintes partem deste namespace ZELA. */
(function (window, $) {
  "use strict";

  var ZELA = window.ZELA = window.ZELA || {};
  var rotulos = (ZELA.dominio && ZELA.dominio.rotulosEstadosApi) || {};
  ZELA.ocorrencias = ZELA.ocorrencias || {};
  ZELA.estados = ZELA.estados || {};
  ZELA.categorias = ZELA.categorias || {};

  $.each({
    reportada: { nome: rotulos.PENDING || "Recebida", classe: "reportada", icone: "flag" },
    resolucao: { nome: rotulos.IN_PROGRESS || "Em acompanhamento", classe: "resolucao", icone: "wrench" },
    resolvida: { nome: rotulos.RESOLVED || "Resolvida", classe: "resolvida", icone: "circle-check" },
    cancelada: { nome: rotulos.REJECTED || "Recusada", classe: "cancelada", icone: "ban" }
  }, function (chave, estado) {
    if (!ZELA.estados[chave]) ZELA.estados[chave] = estado;
  });

  $.each({
    iluminacao: { nome: "Iluminação", icone: "lightbulb" },
    agua: { nome: "Água", icone: "droplet" },
    drenagem: { nome: "Drenagem", icone: "water" },
    vias: { nome: "Vias", icone: "road" },
    residuos: { nome: "Resíduos", icone: "trash" }
  }, function (chave, categoria) {
    if (!ZELA.categorias[chave]) ZELA.categorias[chave] = categoria;
  });

  var $corpo = $("body");
  ZELA.shell = $corpo.data("shell") === "app";
  ZELA.app = $corpo.data("app") || (ZELA.shell ? "" : "publico");
  ZELA.base = $corpo.data("base") || "./";
  ZELA.inicial = $corpo.data("rota-inicial") || "inicio";
  ZELA.corpo = $corpo;

  ZELA.ICONES_CATEGORIA = {
    iluminacao: "lightbulb",
    agua: "droplet",
    drenagem: "water",
    vias: "road",
    residuos: "trash",
    administracao: "building"
  };
  ZELA.CHAVES_CATEGORIA = {
    iluminacao: "iluminacao",
    agua: "agua",
    drenagem: "drenagem",
    vias: "vias",
    residuos: "residuos",
    administracao: "administracao",
    "administracao municipal": "administracao"
  };
  ZELA.ESTADO_API_PARA_UI = {
    PENDING: "reportada",
    IN_PROGRESS: "resolucao",
    RESOLVED: "resolvida",
    REJECTED: "cancelada"
  };
  ZELA.ESTADO_UI_PARA_API = {
    reportada: "PENDING",
    resolucao: "IN_PROGRESS",
    resolvida: "RESOLVED",
    cancelada: "REJECTED"
  };
})(window, jQuery);

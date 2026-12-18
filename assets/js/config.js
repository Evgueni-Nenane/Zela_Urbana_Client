/* Zela Urbana · configuração do cliente
   Em localhost usa a API local. Através de um túnel público usa o túnel
   correspondente do backend. Os endereços são atualizados quando os túneis
   cloudflared ou de contingência arrancam. */
(function (window) {
  "use strict";

  var anfitriao = (window.location.hostname || "").toLowerCase();

  var api;
  if (anfitriao === "localhost" || anfitriao === "127.0.0.1" || anfitriao === "::1") {
    console.log("Executa esta linha!")
    api = "http://localhost:8080/api";
  }

  window.ZELA_API = window.ZELA_API || api;
})(window);

// Nasce vazio de propósito -- gerar o link não escolhe método nem recebe dados de
// cartão mais, isso acontece na página pública (/pagar/:token) quando o cliente abre o
// link, não na hora de gerá-lo (ver GerarLinkPagamentoParcelaUseCase).
export class GerarLinkPagamentoDto {}

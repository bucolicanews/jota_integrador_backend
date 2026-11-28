import { BadRequestException } from '@nestjs/common';
import { ClientesRepositorioPort } from '../../../clientes/aplicacao/portas/clientes-repositorio.port';

export interface TomadorResolvido {
  tomador: { cnpj: string | null; cpf: string | null; nome: string | null };
  snapshotEndereco: {
    email: string | null;
    cep: string | null;
    endereco: string | null;
    numero: string | null;
    complemento: string | null;
    bairro: string | null;
    cidade: string | null;
    estado: string | null;
  };
}

/**
 * Compartilhado por `CriarRascunhoNfseUseCase` e `EditarRascunhoNfseUseCase` -- tomador do
 * cadastro de Clientes sobrepõe os campos digitados; sempre um SNAPSHOT do cadastro no
 * momento da chamada, nunca referência viva (endereço do cliente pode mudar depois, a nota
 * continua refletindo o que valia então).
 */
export async function resolverTomador(
  clientesRepositorio: ClientesRepositorioPort,
  empresaId: string,
  entrada: { tomadorCnpj: string | null; tomadorCpf: string | null; tomadorNome: string | null; tomadorClienteId?: string | null },
): Promise<TomadorResolvido> {
  const vazio: TomadorResolvido['snapshotEndereco'] = {
    email: null,
    cep: null,
    endereco: null,
    numero: null,
    complemento: null,
    bairro: null,
    cidade: null,
    estado: null,
  };

  if (!entrada.tomadorClienteId) {
    return { tomador: { cnpj: entrada.tomadorCnpj, cpf: entrada.tomadorCpf, nome: entrada.tomadorNome }, snapshotEndereco: vazio };
  }

  const cliente = await clientesRepositorio.obterPorId(entrada.tomadorClienteId);
  if (!cliente || cliente.empresaId !== empresaId) {
    throw new BadRequestException('Cliente (tomador) não encontrado');
  }
  const digitosDocumento = (cliente.documento ?? '').replace(/\D/g, '');

  return {
    tomador: {
      cnpj: digitosDocumento.length === 14 ? digitosDocumento : null,
      cpf: digitosDocumento.length === 11 ? digitosDocumento : null,
      nome: cliente.razaoSocial || cliente.nome,
    },
    snapshotEndereco: {
      email: cliente.email,
      cep: cliente.cep,
      endereco: cliente.endereco,
      numero: cliente.numero,
      complemento: cliente.complemento,
      bairro: cliente.bairro,
      cidade: cliente.cidade,
      estado: cliente.estado,
    },
  };
}

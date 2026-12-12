import { Inject, Injectable } from '@nestjs/common';
import { CofreCriptografiaService } from '../../../common/cofre/cofre-criptografia.service';
import { CredenciaisEmpresa, EMPRESAS_REPOSITORIO, EmpresasRepositorioPort } from '../portas/empresas-repositorio.port';

/**
 * Decifra as senhas de portais externos pra devolver em texto claro -- diferente do
 * certificado digital (nunca decifrado fora do backend), aqui o próprio usuário (dono/
 * contador) precisa ler a senha de volta pra usar no portal de terceiros. Quem pode
 * chamar isso é decidido no controller (mesma guarda de posse do resto de /empresas).
 */
@Injectable()
export class ObterCredenciaisEmpresaUseCase {
  constructor(
    @Inject(EMPRESAS_REPOSITORIO) private readonly empresasRepositorio: EmpresasRepositorioPort,
    private readonly cofre: CofreCriptografiaService,
  ) {}

  async executar(empresaId: string): Promise<CredenciaisEmpresa> {
    const cifradas = await this.empresasRepositorio.obterCredenciaisCifradas(empresaId);
    if (!cifradas) {
      return {
        senhaCertificado: null,
        senhaGov: null,
        senhaPrefeituraAnanindeua: null,
        senhaPrefeituraBelem: null,
        senhaSerpro: null,
        senhaSimples: null,
        senhaSisgatBombeiro: null,
      };
    }

    const decifrar = (envelope: string | null) => (envelope ? this.cofre.decifrar(envelope).toString('utf-8') : null);

    return {
      senhaCertificado: decifrar(cifradas.senhaCertificado),
      senhaGov: decifrar(cifradas.senhaGov),
      senhaPrefeituraAnanindeua: decifrar(cifradas.senhaPrefeituraAnanindeua),
      senhaPrefeituraBelem: decifrar(cifradas.senhaPrefeituraBelem),
      senhaSerpro: decifrar(cifradas.senhaSerpro),
      senhaSimples: decifrar(cifradas.senhaSimples),
      senhaSisgatBombeiro: decifrar(cifradas.senhaSisgatBombeiro),
    };
  }
}

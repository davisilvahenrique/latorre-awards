/*
 * Configuração pública do frontend. NÃO coloque senhas, tokens ou resultados aqui:
 * este arquivo é servido publicamente pelo GitHub Pages.
 * Os textos de categorias/indicações vêm do index.html original, sem alterações.
 */

// Limite EXCLUSIVO: a partir de 21/12/2026 00:00:00 (Brasília) nenhuma votação é aceita.
// Equivale a 20/12/2026 às 23h59min59s. O servidor revalida (o relógio do aparelho não é confiável).
const VOTING_DEADLINE = new Date('2026-12-21T00:00:00-03:00').getTime();

const LATORRE_CONFIG = {
  // URL de implantação do Apps Script público, terminada em /exec.
  // Preencha após o deploy (veja o README, seção 8). Vazio = o site mostra aviso de configuração.
  API_URL: 'https://script.google.com/macros/s/AKfycbzJi3ycSZrDBb0A6Fa5_k3YR6L8fIRkvSKrEGpnbJN5QbPGIv4OMdKK6NFuwlyowC79/exec',

  VOTING_DEADLINE: VOTING_DEADLINE,
  DEADLINE_TEXT: 'Até 20/12 às 23h59 — Brasília',
  REQUEST_TIMEOUT_MS: 20000,

  // Ordem alfabética. `id` é estável e é o que o backend valida.
  VOTERS: [
    { id: 'bem', name: 'Bem' },
    { id: 'carmelita', name: 'Carmelita' },
    { id: 'danilo', name: 'Danilo' },
    { id: 'davi', name: 'Davi' },
    { id: 'karen', name: 'Karen' },
    { id: 'luisa', name: 'Luísa' },
    { id: 'miguel', name: 'Miguel' },
    { id: 'momo', name: 'Momo' },
    { id: 'sofia', name: 'Sofia' },
    { id: 'valentina', name: 'Valentina' },
    { id: 'vinicius', name: 'Vinicius' }
  ],

  CATEGORIES: [
    {
      id: 'categoria-01',
      title: 'Melhores momentos do ano',
      description: 'Os acontecimentos que encheram os Latorres de orgulho.',
      nominees: [
        { id: 'indicado-01-1', text: 'Carmelita se mudando para um apartamento' },
        { id: 'indicado-01-2', text: 'Karen finalmente aposentada' },
        { id: 'indicado-01-3', text: 'Luísa viajando de avião pela primeira vez' },
        { id: 'indicado-01-4', text: 'Conhecemos o Murilo' }
      ]
    },
    {
      id: 'categoria-02',
      title: 'Perdeu tudo ou quase tudo',
      description: 'Perrengue do ano — segunda edição.',
      nominees: [
        { id: 'indicado-02-1', text: 'A Meriva da Karen precisando de guincho NOVAMENTE' },
        { id: 'indicado-02-2', text: 'Luísa quebrando o dedinho' },
        { id: 'indicado-02-3', text: 'O pedal da bicicleta quebrando durante o passeio na praia' },
        { id: 'indicado-02-4', text: 'Amora e Cacau aprontando com a moto do Miguel' }
      ]
    },
    {
      id: 'categoria-03',
      title: 'Pérolas do Samuel',
      description: 'O pequeno grande protagonista dos Latorres.',
      nominees: [
        { id: 'indicado-03-1', text: 'Samuel desconvidando o Davi para o seu aniversário' },
        { id: 'indicado-03-2', text: 'Samuel e sua meia com cheiro de Doritos' },
        { id: 'indicado-03-3', text: 'Samuel aparecendo no Instagram da escola' },
        { id: 'indicado-03-4', text: 'Samuel se passando pela Momo no WhatsApp' }
      ]
    },
    {
      id: 'categoria-04',
      title: 'A tecnologia venceu os Latorres',
      description: 'A inclusão digital tem seus desafios.',
      nominees: [
        { id: 'indicado-04-1', text: 'Momo conversando sozinha no WhatsApp' },
        { id: 'indicado-04-2', text: 'Dinda esquecendo o número da própria casa' },
        { id: 'indicado-04-3', text: 'Karen postando o vídeo da Valentina dançando no Instagram e tentando apagar' }
      ]
    },
    {
      id: 'categoria-05',
      title: 'Encontrando famosos como se fosse normal',
      description: 'Os Latorres estão inseridos na alta sociedade.',
      nominees: [
        { id: 'indicado-05-1', text: 'Sofia nas gravações com Galvão Bueno.' },
        { id: 'indicado-05-2', text: 'Sofia com o Menzinho.' },
        { id: 'indicado-05-3', text: 'Valentina reconhecendo a cachorra da Nah Cardoso na clínica.' },
        { id: 'indicado-05-4', text: 'Tio Dani tirando foto com Ricardo Nunes.' }
      ]
    },
    {
      id: 'categoria-06',
      title: 'Frases que marcaram uma geração',
      description: 'Pérolas retiradas diretamente do grupo.',
      nominees: [
        { id: 'indicado-06-1', author: 'Miguel', text: '“Coitada, esses últimos dias a Meriva ficou muita sede.”' },
        { id: 'indicado-06-2', author: 'Karen', text: '“Vou cobrar aluguel kkkkkk.”', context: 'Sobre o marimbondo que fez morada na churrasqueira.' },
        { id: 'indicado-06-3', author: 'Samuel', text: '“É mentira sou eu o Samuel.”', context: 'Utilizando o WhatsApp da Momo.' },
        { id: 'indicado-06-4', author: 'Miguel', text: '“Troca de nome igual eu troco de cueca.”', context: 'Sobre a transformação de Romeu em Julieta.' }
      ]
    },
    {
      id: 'categoria-07',
      title: 'Central de informações dos Latorres',
      description: 'Quem precisa da CNN quando se tem essa família?',
      nominees: [
        { id: 'indicado-07-1', text: 'Momo', context: '♛ Atual campeã.', champion: true },
        { id: 'indicado-07-2', text: 'Dinda', context: 'Sempre querendo saber o babado.' },
        { id: 'indicado-07-3', text: 'Sofia', context: 'Trazendo fofocas externas para o grupo.' },
        { id: 'indicado-07-4', text: 'Miguel', context: 'Acompanhando e comentando os acontecimentos.' }
      ]
    },
    {
      id: 'categoria-08',
      title: 'Velozes e Furiosos: Latorres Edition',
      description: 'Uma família que não tem um minuto de paz com veículos.',
      nominees: [
        { id: 'indicado-08-1', text: 'A Meriva morrendo de sede.' },
        { id: 'indicado-08-2', text: 'Bem ressuscitando o Versalhes.' },
        { id: 'indicado-08-3', text: 'Dinda com o pneu furado.' },
        { id: 'indicado-08-4', text: 'Miguel e a moto atacada pelas cachorras.' }
      ]
    }
  ]
};

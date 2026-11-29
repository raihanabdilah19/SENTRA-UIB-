import { AccountMode } from '../types';
import { normalizeAccountName } from './storage';

export const MPM_UIB_SERVER_CODE = 'MPM-UIB';
export const MPM_UIB_SERVER_KEY =
  '5c9466869e694a527d0956851cbd65d164f83935b837e066a01bc801caeb7b25';
export const MPM_UIB_SERVER_NAME =
  'Majelis Permusyawaratan Mahasiswa (Server Pusat UIB)';
export const MPM_UIB_OWNER_ACCOUNT_KEY =
  '11510b713c71bc6e61ee77099abf7d81fbf1e3d832ec6e94bd2a274bcd239467';
export const MPM_UIB_OWNER_USERNAME = 'mpm_uib';

export interface OrmawaDirectoryEntry {
  username: string;
  instansi: string;
  accountMode: AccountMode;
  accountKey: string;
  passwordHash: string;
  authVerifier: string;
}

// Pre-computed SHA-256 credentials for the 23 official SIAKSI Ormawa UIB accounts.
// Only one-way SHA-256 hashes are stored here; plaintext passwords are never persisted in source code.
export const ORMAWA_DIRECTORY: OrmawaDirectoryEntry[] = [
  {
    username: 'mpm_uib',
    instansi: 'Majelis Permusyawaratan Mahasiswa',
    accountMode: 'server',
    accountKey: '11510b713c71bc6e61ee77099abf7d81fbf1e3d832ec6e94bd2a274bcd239467',
    passwordHash: 'd9719c5c0e9b28faaf236ba2d648e54103707ef20448cd7b85a1463fc7a7c764',
    authVerifier: 'd7a40c708a8a46fc2fe2fbaab71d2d2f554fa659b00f0b9b81deb8951b36dde6',
  },
  {
    username: 'bem_uib',
    instansi: 'Badan Eksekutif Mahasiswa',
    accountMode: 'client',
    accountKey: 'b5d8eff79ed70203d1da174914c48dab63afe0ef27219f8ac3d51e55e8d47f8e',
    passwordHash: '0c4e216df400591b24ff14a636ac3b31d4414a228ea98f0638715644bb313b99',
    authVerifier: 'aa10169f10bb932c9dd17cabd0b075e041481f58e5f2889df8047ced94fdaf24',
  },
  {
    username: 'kpr_uib',
    instansi: 'Komisi Pemilihan Raya Mahasiswa',
    accountMode: 'client',
    accountKey: 'a9d7218f4c8e97a65fe280aa178d7f596e3750145637a01782295d2bd946a254',
    passwordHash: 'ec2a203eed28c6c57723508b459d7b14cc18cf68ed7faee83d59e26a707d9667',
    authVerifier: '2b053d17d046d7a9b9d09876e188874029ba69e0c63fc0391d609625811be097',
  },
  {
    username: 'himmpro_mpi',
    instansi: 'Himmpro Manajemen Pendidikan Islam',
    accountMode: 'client',
    accountKey: '8796a85860b7c8a4c872d03699648c514aa1a5d7df784349fc836a4c7b0d0dcc',
    passwordHash: '20453eee821c216d00c6ec7a531a9e641c45daf802bb86b2bf3d0bf0d89ea3a4',
    authVerifier: 'e916fa56f2128278633cbea093fa3bb8690f74e8ca0fcfcaacbb75cc1430ca36',
  },
  {
    username: 'himmpro_pba',
    instansi: 'Himmpro Pendidikan Bahasa Arab',
    accountMode: 'client',
    accountKey: 'dc10efa88ad7bd5b57688e13f8a234ad6bd07cc3564ab10eb8fcd7b08d65bf96',
    passwordHash: '2219dee6fa841d42f19bd802cdfb30a475a229e9340c620db6a1f07203ee50a9',
    authVerifier: 'c47039af1c6fc572e963320ce61998534c2b30b375416e6ca87881039cad54b0',
  },
  {
    username: 'himmpro_pgmi',
    instansi: 'Himmpro Pendidikan Guru MI',
    accountMode: 'client',
    accountKey: '4d90016c1e0933d0ef02aca96270806e22bddeed659d9837d4c61daca77378b6',
    passwordHash: 'dcdbdd45d387399dd49e1ada57911df91e02f7029ed14546d7e8bb951e5f188e',
    authVerifier: '1947bc144cf1eaabf3641bdaeaeb28fcf08fb503cee32680a6974a1b026ccfdb',
  },
  {
    username: 'himmpro_bkpi',
    instansi: 'Himmpro Bimbingan Konseling Pendidikan Islam',
    accountMode: 'client',
    accountKey: '8eea14bf98c4bba8618ffd94e9f266a2a644c3fb9289352f9213ceaa7d8c1836',
    passwordHash: '7514c078b9ea812e6e120dff6aadf981bc57472711f2dc07cf51bc41e90858d5',
    authVerifier: 'e2699fe8ac79db1f23909a84aaf69f276608a556c7bf8029fce5ef62fc2ef325',
  },
  {
    username: 'himmpro_kpi',
    instansi: 'Himmpro Komunikasi Penyiaran Islam',
    accountMode: 'client',
    accountKey: 'd0aed8b78fd92872aa478f0eb82941d845d6c631a4699d756896d546d737e716',
    passwordHash: '9c2d15bbc34af33e2959a270798fb91e5bceb3b85b59659b6d3a0598e49fd8a2',
    authVerifier: '69bb9f3666c293f6406c4a26b098bdac7705b691f125260525f490b4195d8ea4',
  },
  {
    username: 'himmpro_md',
    instansi: 'Himmpro Manajemen Dakwah',
    accountMode: 'client',
    accountKey: '7ed5f553377c1c8f15c9d2dffab8100e359505651e64fa9916b528740f4c2443',
    passwordHash: '1fdaee370d62ac18cf381592952b5326c9461e3c5ae6097c2dc99f5c09000783',
    authVerifier: 'ff548a0ff71e45085fdc56837576884da873cd8e73361477ccce2736e5cb5680',
  },
  {
    username: 'himmpro_esy',
    instansi: 'Himmpro Ekonomi Syariah',
    accountMode: 'client',
    accountKey: '9f668c77cdeb465b10ac3fcb8609f74b0726f403c4d8a697c8d849a86b8d43ed',
    passwordHash: '19e88e5030614d9c0520b91a81ab09f8c0753cdbabe36fa89c0a842e631f7654',
    authVerifier: 'ec12e27e04ca84a79810956003636018915f1e5e5d52f4ae5575ca02ea5e5770',
  },
  {
    username: 'himmpro_mbs',
    instansi: 'Himmpro Manajemen Bisnis Syariah',
    accountMode: 'client',
    accountKey: '38c369762bcd156565bb7e0531272829160a0ca875970d410c6fea0016881869',
    passwordHash: '94eaafbe0f03daf3f7ec05b84724b982fe5639869cb0c167a9726be4bea81bc3',
    authVerifier: '95cc5fdf7cecbd1792cc179baa619fd1b864ed8211e9d3d5fbe11b5135ae684d',
  },
  {
    username: 'himmpro_pbs',
    instansi: 'Himmpro Perbankan Syariah',
    accountMode: 'client',
    accountKey: '493ffae61ec294ab5ce33e3ff9cc3b76126f83a9b25912ac1abbfedd52c44858',
    passwordHash: '20e76cb58a1f4b0bd7fe63381e1116a2b07411b62104a474ca0c9da94b623fe6',
    authVerifier: 'd9abacd33c0f13817ae0f0912d08beb26d017132b616df60b19be1b3af1419d1',
  },
  {
    username: 'himmpro_kebidanan',
    instansi: 'Himmpro Kebidanan',
    accountMode: 'client',
    accountKey: '334842c23f4ae6197761091daee3c38be65440380aa4dfb34b785806d5234d1f',
    passwordHash: 'f82bf556872aff370cd4b853f8b408a248a37a6974c99208148cd693c8efa2a3',
    authVerifier: '887d3c4b80474af155ab1fa0e70ac1ae3a1978d115d7d83cb621118d809adaea',
  },
  {
    username: 'ukm_perpustakaankeliling',
    instansi: 'UKM Perpustakaan Keliling',
    accountMode: 'client',
    accountKey: 'f24b59fd5727bc10c1c879a3b7f36d8fd08b8c641d9e9ee9c27243d62e5f4056',
    passwordHash: '996cda90e6a2d8bc8f7313024c2a6c08c3379e243380183162e2f493585e1db4',
    authVerifier: 'bd39bac94ec0113dc1ef872fc7234317c0ef008a1870c05be60b715474e6fc25',
  },
  {
    username: 'ukm_wanarga',
    instansi: 'UKM Wanarga',
    accountMode: 'client',
    accountKey: 'ee4b287e7959843ceff573017ae40c3165dec2f66d7680f8041ea2fb42f5ae04',
    passwordHash: 'cedb432fefd370eaef43f6304bee5eb601fa3b784ab9d55c4adab853c81deb6a',
    authVerifier: '0f596756e22d0960d01a32423a521a39a69f0f80413532bf273e8476e4fdf375',
  },
  {
    username: 'ukm_tari',
    instansi: 'UKM Tari',
    accountMode: 'client',
    accountKey: 'e966ac6547de42c1cdbc30591f476c566b8f5d0c639312c6adc01946ca638419',
    passwordHash: 'bfa47ce93aad3542f7e6534c170b8f0009ab8443fce70776dbf4080933753188',
    authVerifier: '393f12a703cdcabf87dc9a9eb065ef0fa1222f07f010f96d7bc1bdfbe0f8f30c',
  },
  {
    username: 'ukm_racana',
    instansi: 'UKM Racana',
    accountMode: 'client',
    accountKey: '372d66ada1d81969b52bf74927f610117a8e2e94ab139932316a35a4dc2d7e4c',
    passwordHash: 'd382c7762384e1e6f71261ded18464de7130c11f9dc8ea3e9e92df2a700b5b8a',
    authVerifier: 'eedc4912850b7efa729bbf979f2c807baa441bac8e3201f5649e7cc6bb330e5c',
  },
  {
    username: 'ukm_fiqsi',
    instansi: 'UKM Fiqsi',
    accountMode: 'client',
    accountKey: '6192d003b71ca0224e3455b2d5c6779de5d137520e550b8426974569f07e42b8',
    passwordHash: '8ffb55a682a84aba1f10f96b246c31901bc94bbb04af402911e16b40683ad6ca',
    authVerifier: 'f81bff1206ef51510f38aa589cf6b6ff00de3c4c2f7e48faf29c5d584d0c9483',
  },
  {
    username: 'ukm_futsal',
    instansi: 'UKM Futsal',
    accountMode: 'client',
    accountKey: 'ebdb7fc23154c85d8e2673f14c3839db2b802c7990a3ec003cea015de8c1fc08',
    passwordHash: 'd4016004c3e85c13ce75ff95eac79d87ece03312d2d45ebd36ddfb13c5fc0f7d',
    authVerifier: '03be903b0f97cfccce483955e2cc822933def32880a1b197188a573139543fec',
  },
  {
    username: 'ukm_imanada',
    instansi: 'UKM Imanada',
    accountMode: 'client',
    accountKey: 'b672f489410c4a2c27a0b082ecff0badefa8be942bca6b361c320f2b65a0f41e',
    passwordHash: '07c6bbc75f18852d7aa560b52086777a8f04a274525b6c4de6bf6fd39e99c52e',
    authVerifier: '4a2bf670a0aa5022a8027da8530fec91e2d0da31d4edc940dd0a27442a1dd90f',
  },
  {
    username: 'ukm_taekwondo',
    instansi: 'UKM Taekwondo',
    accountMode: 'client',
    accountKey: '3d5ed7ff4b033d85aad475c45db7c29405aca77ad999be652284161485bf5b52',
    passwordHash: 'fb41217409db92431d2d90c67152984989591308745f9df7a1b7d801155a62f1',
    authVerifier: '8c125aa87401e002388966b2cc6e8cbb4570b6574a017e6ac17798bd56f3d77f',
  },
  {
    username: 'ukm_jqh',
    instansi: 'UKM JQH',
    accountMode: 'client',
    accountKey: 'fa96dcf70c2a20bb4a625c6009b58a0b3da8fa53897e8cec47152851be0714cb',
    passwordHash: '88c377573f74f05bf0a603f210f2ac1f204614a9f94e09dbabd5e85fd7a8f62d',
    authVerifier: '0426422cfb1287f32e52a7ad4543f0e51a4d7fec7c1417e44c2be4f8764986bf',
  },
  {
    username: 'ukm_iqustic',
    instansi: 'UKM IQUSTIC',
    accountMode: 'client',
    accountKey: 'b93367091383497ce763b4ed164e26294c4bdc6a9209c680727c9f27da0c4e9f',
    passwordHash: '1f115bb192d28b0c1cbf745fbff209f7fe0a621919a2d0f53ce1bac7bd67288e',
    authVerifier: 'a261ae0cc931b703a3c9943d918432f30b873e6b21d7c58f85599dfc18ee7c6b',
  },
];

export const ORMAWA_DIRECTORY_BY_KEY: Record<string, OrmawaDirectoryEntry> = Object.fromEntries(
  ORMAWA_DIRECTORY.map((entry) => [entry.accountKey, entry])
);

export const findOrmawaByAccountKey = (
  accountKey: string
): OrmawaDirectoryEntry | undefined => ORMAWA_DIRECTORY_BY_KEY[accountKey];

export const isMpmServerUsername = (name: string): boolean =>
  normalizeAccountName(name) === MPM_UIB_OWNER_USERNAME;

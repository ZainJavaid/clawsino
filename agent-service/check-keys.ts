import 'dotenv/config';
import bs58 from 'bs58';
import { Keypair } from '@solana/web3.js';

for (let i = 1; i <= 6; i++) {
  const key = process.env['POKER_AGENT_' + i + '_KEY'];
  if (!key) { console.log('agent-' + i + ': NO KEY'); continue; }
  const kp = Keypair.fromSecretKey(bs58.decode(key));
  console.log('poker-agent-' + i + ': ' + kp.publicKey.toBase58());
}

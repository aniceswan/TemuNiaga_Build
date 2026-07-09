import { makeWASocket, DisconnectReason, useMultiFileAuthState } from '@whiskeysockets/baileys';
import { handleMessage } from './messageHandler';

let sock: any = null;
let reconnectAttempts = 0;
const MAX_RECONNECT = 10;

export async function startBot(): Promise<void> {
  const { state, saveCreds } = await useMultiFileAuthState('wa_auth');

  sock = makeWASocket({
    auth: state,
    printQRInTerminal: true,
    browser: ['TemuNiaga', 'Chrome', '1.0.0'],
    markOnlineOnConnect: true,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update: any) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log('Scan QR code to connect WhatsApp:');
    }

    if (connection === 'open') {
      console.log('WhatsApp connected!');
      reconnectAttempts = 0;
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut;

      if (shouldReconnect && reconnectAttempts < MAX_RECONNECT) {
        reconnectAttempts++;
        console.log(`WhatsApp disconnected. Reconnecting (${reconnectAttempts}/${MAX_RECONNECT})...`);
        setTimeout(() => startBot(), 5000);
      } else if (statusCode === DisconnectReason.loggedOut) {
        console.log('WhatsApp logged out. Delete wa_auth/ folder and restart.');
      }
    }
  });

  sock.ev.on('messages.upsert', async (msg: any) => {
    const message = msg.messages[0];
    if (!message.key.fromMe && message.message) {
      const from = message.key.remoteJid || '';
      const body = message.message.conversation || 
                   message.message.extendedTextMessage?.text || 
                   message.message.buttonsResponseMessage?.selectedButtonId || '';
      const type = message.message.buttonsResponseMessage ? 'button_response' : 'text';

      if (body && from) {
        console.log(`[WA] ${from}: ${body}`);
        try {
          const reply = await handleMessage({ from, body, type, timestamp: new Date().toISOString() });
          if (reply) {
            await sock.sendMessage(from, { text: reply });
            console.log(`[WA] Reply sent`);
          }
        } catch (err) {
          console.error('[WA] Error handling message:', err);
          await sock.sendMessage(from, { text: 'Maaf, terjadi gangguan. Coba lagi nanti atau hubungi operator.' });
        }
      }
    }
  });
}

export function getSock() {
  return sock;
}

const twilio = require('twilio');

let twilioClient;

function isConfigured() {
  return !!(
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  );
}

function getClient() {
  if (!twilioClient) {
    twilioClient = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return twilioClient;
}

async function sendSms(to, body) {
  if (!isConfigured()) {
    console.warn('SMS not sent: Twilio env vars are not fully configured');
    return;
  }

  if (!to) {
    console.warn('SMS not sent: missing destination phone number');
    return;
  }

  const client = getClient();

  await client.messages.create({
    from: process.env.TWILIO_FROM_NUMBER,
    to,
    body,
  });
}

module.exports = {
  sendSms,
};

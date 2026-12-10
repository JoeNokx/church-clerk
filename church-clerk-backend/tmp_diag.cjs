require('dotenv').config();
const mongoose = require('mongoose');

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;

  // find subscriptions on hourly interval
  const subs = await db.collection('subscriptions').find({ billingInterval: 'hourly' }).toArray();
  console.log('HOURLY SUBS:', JSON.stringify(subs.map(s => ({
    _id: s._id, church: s.church, plan: s.plan, planName: s.planName,
    status: s.status, billingInterval: s.billingInterval,
    nextBillingDate: s.nextBillingDate, lastBillingDate: s.lastBillingDate,
    paymentMethods: s.paymentMethods, createdAt: s.createdAt
  })), null, 2));

  // find any subscription with nextBillingDate <= now regardless of interval
  const dueSubs = await db.collection('subscriptions').find({
    nextBillingDate: { $lte: new Date() },
    status: { $in: ['active', 'past_due'] }
  }).toArray();
  console.log('DUE SUBS:', JSON.stringify(dueSubs.map(s => ({
    _id: s._id, church: s.church, plan: s.plan, status: s.status,
    billingInterval: s.billingInterval, nextBillingDate: s.nextBillingDate
  })), null, 2));

  // look for billing/transaction records
  for (const name of ['billinghistories', 'transactions', 'payments', 'billingtransactions']) {
    const docs = await db.collection(name).find({}).sort({ createdAt: -1 }).limit(5).toArray().catch(() => []);
    if (docs.length) console.log(name.toUpperCase() + ':', JSON.stringify(docs, null, 2));
  }

  await mongoose.disconnect();
})().catch((e) => { console.error('ERR', e); process.exit(1); });

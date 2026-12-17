import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';

async function runTests() {
  await connectDatabase(process.env.MONGODB_URI);
  const app = createApp();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const api = async (path, { method = 'GET', token, body } = {}) => {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    return { status: res.status, data };
  };

  try {
    // 1. Health check
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'connected');
    console.log('PASS: /api/health connected');

    // 2. Domain validation on registration
    const badReg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'External User',
        email: 'outsider@gmail.com',
        password: 'password123',
        department: 'CSE',
      },
    });
    assert.equal(badReg.status, 400);
    console.log('PASS: Non-college email rejected with 400');

    // 3. Login as two seeded students
    const aaravLogin = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'aarav.mehta22@paruluniversity.ac.in',
        password: 'demo1234',
      },
    });
    assert.equal(aaravLogin.status, 200);
    const aaravToken = aaravLogin.data.token;

    const priyaLogin = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: 'priya.nair23@paruluniversity.ac.in',
        password: 'demo1234',
      },
    });
    assert.equal(priyaLogin.status, 200);
    const priyaToken = priyaLogin.data.token;
    console.log('PASS: Seeded students authenticated with JWT');

    // 4. CREATE resource (invalid + valid)
    const invalidCreate = await api('/api/resources', {
      method: 'POST',
      token: aaravToken,
      body: { title: 'ab' },
    });
    assert.equal(invalidCreate.status, 400);

    const created = await api('/api/resources', {
      method: 'POST',
      token: aaravToken,
      body: {
        title: 'Digital Oscilloscope Probe Kit',
        description: '100MHz 1x/10x oscilloscope probe set with BNC calibration tool.',
        category: 'Electronics',
        condition: 'Like New',
        imageUrl: '/images/arduino.svg',
        pickupLocation: 'PIET Electronics Lab 2',
        maxLoanDays: 5,
      },
    });
    assert.equal(created.status, 201);
    const resourceId = created.data.resource.id;
    console.log('PASS: CREATE resource (201) + invalid payload rejected (400)');

    // 5. READ resources (list, category filter, keyword search, detail)
    const listAll = await api('/api/resources');
    assert.equal(listAll.status, 200);
    assert.ok(listAll.data.resources.some((r) => r.id === resourceId));

    const filtered = await api(
      '/api/resources?category=Electronics&search=Oscilloscope',
    );
    assert.equal(filtered.status, 200);
    assert.equal(filtered.data.resources.length, 1);

    const detail = await api(`/api/resources/${resourceId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.data.resource.owner.verifiedCampusMember, true);
    console.log('PASS: READ list, category filter, keyword search, detail');

    // 6. UPDATE resource (non-owner rejected 403, owner allowed 200)
    const nonOwnerEdit = await api(`/api/resources/${resourceId}`, {
      method: 'PATCH',
      token: priyaToken,
      body: { title: 'Hijacked Title' },
    });
    assert.equal(nonOwnerEdit.status, 403);

    const ownerEdit = await api(`/api/resources/${resourceId}`, {
      method: 'PATCH',
      token: aaravToken,
      body: {
        pickupLocation: 'PIET Electronics Lab 3',
        condition: 'Good',
      },
    });
    assert.equal(ownerEdit.status, 200);
    assert.equal(ownerEdit.data.resource.pickupLocation, 'PIET Electronics Lab 3');
    console.log('PASS: UPDATE owner-only guard (403) + owner edit (200)');

    // 7. Borrow constraints: owner cannot borrow own resource
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const selfBorrow = await api('/api/requests', {
      method: 'POST',
      token: aaravToken,
      body: {
        resourceId,
        startDate: today,
        endDate: tomorrow,
        note: 'Self borrow test',
      },
    });
    assert.equal(selfBorrow.status, 403);
    console.log('PASS: Owner self-borrow rejected (403)');

    // 8. Borrow available resource -> approve -> unavailable rejects new request -> return
    const borrowReq = await api('/api/requests', {
      method: 'POST',
      token: priyaToken,
      body: {
        resourceId,
        startDate: today,
        endDate: tomorrow,
        note: 'Need for circuit debug lab',
      },
    });
    assert.equal(borrowReq.status, 201);
    const reqId = borrowReq.data.request.id;

    const approved = await api(`/api/requests/${reqId}/status`, {
      method: 'PATCH',
      token: aaravToken,
      body: { action: 'approve' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.request.resource.status, 'borrowed');

    const unavailableBorrow = await api('/api/requests', {
      method: 'POST',
      token: priyaToken,
      body: {
        resourceId,
        startDate: today,
        endDate: tomorrow,
        note: 'Trying while borrowed',
      },
    });
    assert.equal(unavailableBorrow.status, 409);

    const returned = await api(`/api/requests/${reqId}/status`, {
      method: 'PATCH',
      token: aaravToken,
      body: { action: 'returned' },
    });
    assert.equal(returned.status, 200);
    assert.equal(returned.data.request.resource.status, 'available');
    console.log('PASS: Borrow lifecycle + unavailable resource guard (409)');

    // 9. DELETE resource (non-owner rejected 403, owner allowed 200, verify 404)
    const nonOwnerDelete = await api(`/api/resources/${resourceId}`, {
      method: 'DELETE',
      token: priyaToken,
    });
    assert.equal(nonOwnerDelete.status, 403);

    const ownerDelete = await api(`/api/resources/${resourceId}`, {
      method: 'DELETE',
      token: aaravToken,
    });
    assert.equal(ownerDelete.status, 200);

    const afterDelete = await api(`/api/resources/${resourceId}`);
    assert.equal(afterDelete.status, 404);
    console.log('PASS: DELETE owner-only guard (403) + delete (200) + 404 check');

    console.log('ALL CRUD AND SECURITY TESTS PASSED');
  } finally {
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});

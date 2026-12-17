import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { BorrowRequest } from '../src/models/BorrowRequest.js';

function dateOffset(days) {
  const now = new Date();
  const d = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days),
  );
  return d.toISOString().slice(0, 10);
}

async function runQaSuite() {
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

  let createdResourceId = null;

  try {
    // Health & AI availability check
    const health = await api('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.database, 'connected');
    assert.equal(health.data.aiConfigured, false);
    console.log('PASS [Health/AI]: DB connected, aiConfigured=false handled cleanly');

    // Unauthorized access checks
    const noAuthCreate = await api('/api/resources', {
      method: 'POST',
      body: { title: 'Test Item' },
    });
    assert.equal(noAuthCreate.status, 401);

    const badTokenMe = await api('/api/auth/me', { token: 'invalid.jwt.token' });
    assert.equal(badTokenMe.status, 401);

    const badDomainReg = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'External',
        email: 'user@example.com',
        password: 'password123',
        department: 'CSE',
      },
    });
    assert.equal(badDomainReg.status, 400);
    console.log('PASS [Auth Guards]: Unauthenticated (401), invalid JWT (401), non-campus email (400)');

    // Sign in Owner (Aarav), Borrower (Priya), Third User (Rohan)
    const ownerToken = (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'aarav.mehta22@paruluniversity.ac.in', password: 'demo1234' },
      })
    ).data.token;
    const borrowerToken = (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'priya.nair23@paruluniversity.ac.in', password: 'demo1234' },
      })
    ).data.token;
    const thirdToken = (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: 'rohan.kulkarni22@paruluniversity.ac.in', password: 'demo1234' },
      })
    ).data.token;

    // Missing form fields check
    const missingFields = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: { title: 'QA' },
    });
    assert.equal(missingFields.status, 400);

    const badImg = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'QA Fluke Multimeter',
        description: 'Digital multimeter with probes and protective holster.',
        category: 'Electronics',
        condition: 'Like New',
        imageUrl: 'javascript:alert(1)',
        pickupLocation: 'PIET Lab 1',
      },
    });
    assert.equal(badImg.status, 400);
    console.log('PASS [Validation]: Missing fields (400) and unsafe image URL (400)');

    // 1. Create resource listing
    const createRes = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'QA Fluke 117 True-RMS Multimeter',
        description: 'Digital multimeter with test leads, magnetic hanger, and carrying pouch.',
        category: 'Electronics',
        condition: 'Like New',
        imageUrl: '/images/arduino.svg',
        pickupLocation: 'PIET Electrical Lab 4',
        maxLoanDays: 5,
      },
    });
    assert.equal(createRes.status, 201);
    createdResourceId = createRes.data.resource.id;
    console.log('PASS [1. Create]: Resource created (201)');

    // 2. Search for resource + category filter + empty search results
    const searchRes = await api('/api/resources?category=Electronics&search=Fluke%20117');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.resources.length, 1);
    assert.equal(searchRes.data.resources[0].id, createdResourceId);

    const emptySearch = await api('/api/resources?search=nonexistent_qa_item_999');
    assert.equal(emptySearch.status, 200);
    assert.equal(emptySearch.data.resources.length, 0);
    assert.equal(emptySearch.data.meta.filteredCount, 0);
    console.log('PASS [2. Search & Empty]: Keyword + category match and empty search (0 results)');

    // Invalid dates & self-borrow checks
    const selfBorrow = await api('/api/requests', {
      method: 'POST',
      token: ownerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(3),
      },
    });
    assert.equal(selfBorrow.status, 403);

    const pastDate = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(-1),
        endDate: dateOffset(2),
      },
    });
    assert.equal(pastDate.status, 400);

    const invalidRange = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(3),
        endDate: dateOffset(1),
      },
    });
    assert.equal(invalidRange.status, 400);

    const malformedDate = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: 'not-a-date',
        endDate: dateOffset(2),
      },
    });
    assert.equal(malformedDate.status, 400);

    const overMaxDays = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(10),
      },
    });
    assert.equal(overMaxDays.status, 400);
    console.log('PASS [Date & Owner Rules]: Self-borrow (403), past/reversed/malformed/exceeding dates (400)');

    // 3. Submit borrowing request from another user + duplicate pending check
    const borrowCreate = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(4),
        note: 'Needed for power electronics circuit testing.',
      },
    });
    assert.equal(borrowCreate.status, 201);
    assert.equal(borrowCreate.data.request.status, 'PENDING');
    const requestId = borrowCreate.data.request.id;

    const dupPending = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(2),
        endDate: dateOffset(4),
      },
    });
    assert.equal(dupPending.status, 409);
    console.log('PASS [3. Request + Duplicate]: Request submitted (PENDING), duplicate rejected (409)');

    // 4. Approve request as owner (non-owner blocked 403) + overlapping third-user blocked 409
    const nonOwnerApprove = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'approve' },
    });
    assert.equal(nonOwnerApprove.status, 403);

    const approveRes = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'approve' },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.request.status, 'APPROVED');

    const overlapThird = await api('/api/requests', {
      method: 'POST',
      token: thirdToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(2),
        endDate: dateOffset(5),
      },
    });
    assert.equal(overlapThird.status, 409);
    console.log('PASS [4. Approve + Overlap]: Approved (APPROVED), overlapping period blocked (409)');

    // DB consistency: cannot delete resource while APPROVED booking exists
    const deleteWhileApproved = await api(`/api/resources/${createdResourceId}`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(deleteWhileApproved.status, 409);

    // 5. Confirm item handover -> ACTIVE + resource becomes borrowed
    const handoverRes = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'handover' },
    });
    assert.equal(handoverRes.status, 200);
    assert.equal(handoverRes.data.request.status, 'ACTIVE');
    assert.equal(handoverRes.data.request.resource.status, 'borrowed');

    // DB consistency: cannot manually override resource status while ACTIVE
    const overrideStatus = await api(`/api/resources/${createdResourceId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'available' },
    });
    assert.equal(overrideStatus.status, 409);
    console.log('PASS [5. Handover + DB Guards]: ACTIVE, resource=borrowed, delete/status-override blocked (409)');

    // 6. Initiate return as borrower (owner blocked 403) -> RETURN_REQUESTED
    const ownerReturnInit = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'request_return' },
    });
    assert.equal(ownerReturnInit.status, 403);

    const returnInit = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'request_return' },
    });
    assert.equal(returnInit.status, 200);
    assert.equal(returnInit.data.request.status, 'RETURN_REQUESTED');
    console.log('PASS [6. Initiate Return]: RETURN_REQUESTED by borrower (owner blocked 403)');

    // 7. Confirm successful return as owner (borrower blocked 403) -> COMPLETED + resource available
    const borrowerConfirm = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(borrowerConfirm.status, 403);

    const confirmReturn = await api(`/api/requests/${requestId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(confirmReturn.status, 200);
    assert.equal(confirmReturn.data.request.status, 'COMPLETED');
    assert.equal(confirmReturn.data.request.resource.status, 'available');
    console.log('PASS [7. Confirm Return]: COMPLETED, resource restored to available');

    // Unavailable resource check
    const pauseRes = await api(`/api/resources/${createdResourceId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'unavailable' },
    });
    assert.equal(pauseRes.status, 200);

    const reqWhileUnavailable = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(3),
      },
    });
    assert.equal(reqWhileUnavailable.status, 409);
    console.log('PASS [Unavailable Guard]: Requests to unavailable resource rejected (409)');

    // Non-owner edit/delete blocked, owner delete succeeds after completion
    const nonOwnerEdit = await api(`/api/resources/${createdResourceId}`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { title: 'Unauthorized Edit' },
    });
    assert.equal(nonOwnerEdit.status, 403);

    const nonOwnerDelete = await api(`/api/resources/${createdResourceId}`, {
      method: 'DELETE',
      token: borrowerToken,
    });
    assert.equal(nonOwnerDelete.status, 403);

    const ownerDelete = await api(`/api/resources/${createdResourceId}`, {
      method: 'DELETE',
      token: ownerToken,
    });
    assert.equal(ownerDelete.status, 200);
    createdResourceId = null;
    console.log('PASS [Owner Edit/Delete]: Non-owner blocked (403), owner cleanup succeeded (200)');

    console.log('FULL QA SUITE PASSED');
  } finally {
    if (createdResourceId) {
      await BorrowRequest.deleteMany({ resource: createdResourceId });
      await mongoose.model('Resource').deleteOne({ _id: createdResourceId });
    }
    server.close();
    await mongoose.disconnect();
  }
}

runQaSuite().catch((err) => {
  console.error('QA SUITE FAILED:', err);
  process.exit(1);
});

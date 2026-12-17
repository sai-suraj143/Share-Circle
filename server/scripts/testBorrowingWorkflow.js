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

  let createdResourceId = null;
  const createdRequestIds = [];

  try {
    // Sign in two different campus users (Owner: Aarav, Borrower: Priya)
    const ownerRes = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav.mehta22@paruluniversity.ac.in', password: 'demo1234' },
    });
    assert.equal(ownerRes.status, 200);
    const ownerToken = ownerRes.data.token;

    const borrowerRes = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'priya.nair23@paruluniversity.ac.in', password: 'demo1234' },
    });
    assert.equal(borrowerRes.status, 200);
    const borrowerToken = borrowerRes.data.token;

    const thirdUserRes = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'rohan.kulkarni22@paruluniversity.ac.in', password: 'demo1234' },
    });
    assert.equal(thirdUserRes.status, 200);
    const thirdToken = thirdUserRes.data.token;

    // Owner creates a fresh test resource
    const created = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'Logic Analyzer 8-Channel USB',
        description: 'Compact 24MHz 8-channel logic analyzer with test clips and USB cable.',
        category: 'Electronics',
        condition: 'Like New',
        imageUrl: '/images/arduino.svg',
        pickupLocation: 'PIET Embedded Lab',
        maxLoanDays: 7,
      },
    });
    assert.equal(created.status, 201);
    createdResourceId = created.data.resource.id;

    // Rule 1: Owner cannot request their own resource
    const ownBorrow = await api('/api/requests', {
      method: 'POST',
      token: ownerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(3),
      },
    });
    assert.equal(ownBorrow.status, 403);
    console.log('PASS Rule 1: Owner self-borrow rejected (403)');

    // Rule 2: Start date must be strictly before end date
    const sameDay = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(2),
        endDate: dateOffset(2),
      },
    });
    assert.equal(sameDay.status, 400);

    const reversedDates = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(4),
        endDate: dateOffset(2),
      },
    });
    assert.equal(reversedDates.status, 400);
    console.log('PASS Rule 2: Start >= End rejected (400)');

    // Rule 3: Past borrowing dates must be rejected
    const pastDates = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(-2),
        endDate: dateOffset(1),
      },
    });
    assert.equal(pastDates.status, 400);
    console.log('PASS Rule 3: Past borrowing dates rejected (400)');

    // Borrower submits valid PENDING request & cancels it (PENDING -> CANCELLED)
    const reqToCancel = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(3),
        note: 'Testing cancel flow',
      },
    });
    assert.equal(reqToCancel.status, 201);
    assert.equal(reqToCancel.data.request.status, 'PENDING');
    createdRequestIds.push(reqToCancel.data.request.id);

    // Owner cannot cancel borrower's request
    const ownerCancel = await api(`/api/requests/${reqToCancel.data.request.id}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'cancel' },
    });
    assert.equal(ownerCancel.status, 403);

    const cancelled = await api(`/api/requests/${reqToCancel.data.request.id}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'cancel' },
    });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.data.request.status, 'CANCELLED');
    console.log('PASS: PENDING -> CANCELLED by borrower (owner blocked 403)');

    // Borrower submits request -> Owner REJECTS (PENDING -> REJECTED)
    const reqToReject = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(3),
      },
    });
    assert.equal(reqToReject.status, 201);
    createdRequestIds.push(reqToReject.data.request.id);

    // Rule 5: Borrower cannot approve/reject
    const borrowerApprove = await api(`/api/requests/${reqToReject.data.request.id}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'reject' },
    });
    assert.equal(borrowerApprove.status, 403);

    const rejected = await api(`/api/requests/${reqToReject.data.request.id}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'reject' },
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.data.request.status, 'REJECTED');
    console.log('PASS Rule 5: PENDING -> REJECTED by owner (borrower blocked 403)');

    // Full Journey: PENDING -> APPROVED -> ACTIVE -> RETURN_REQUESTED -> COMPLETED
    const mainReq = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(1),
        endDate: dateOffset(4),
        note: 'Need for SPI bus debugging',
      },
    });
    assert.equal(mainReq.status, 201);
    const mainReqId = mainReq.data.request.id;
    createdRequestIds.push(mainReqId);

    // Rule 8: Cannot handover before APPROVED
    const prematureHandover = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'handover' },
    });
    assert.equal(prematureHandover.status, 409);

    // Owner approves (PENDING -> APPROVED)
    const approved = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'approve' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.data.request.status, 'APPROVED');

    // Rule 4: Third user overlapping period [2..5] must be rejected (409)
    const overlapReq = await api('/api/requests', {
      method: 'POST',
      token: thirdToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(2),
        endDate: dateOffset(5),
      },
    });
    assert.equal(overlapReq.status, 409);
    console.log('PASS Rule 4: Overlapping approved period blocked (409)');

    // Third user non-overlapping future period [5..7] is allowed as PENDING
    const futureReq = await api('/api/requests', {
      method: 'POST',
      token: thirdToken,
      body: {
        resourceId: createdResourceId,
        startDate: dateOffset(5),
        endDate: dateOffset(7),
      },
    });
    assert.equal(futureReq.status, 201);
    createdRequestIds.push(futureReq.data.request.id);

    // Owner confirms handover (APPROVED -> ACTIVE)
    const active = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'handover' },
    });
    assert.equal(active.status, 200);
    assert.equal(active.data.request.status, 'ACTIVE');
    assert.equal(active.data.request.resource.status, 'borrowed');

    // Rule 6: Only borrower can initiate return (owner rejected 403)
    const ownerReturnInit = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'request_return' },
    });
    assert.equal(ownerReturnInit.status, 403);

    // Borrower initiates return (ACTIVE -> RETURN_REQUESTED)
    const returnReq = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'request_return' },
    });
    assert.equal(returnReq.status, 200);
    assert.equal(returnReq.data.request.status, 'RETURN_REQUESTED');

    // Rule 7: Only owner can confirm return (borrower rejected 403)
    const borrowerConfirmReturn = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(borrowerConfirmReturn.status, 403);

    // Owner confirms return (RETURN_REQUESTED -> COMPLETED, resource back to available)
    const completed = await api(`/api/requests/${mainReqId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(completed.status, 200);
    assert.equal(completed.data.request.status, 'COMPLETED');
    assert.equal(completed.data.request.resource.status, 'available');
    console.log('PASS Full Journey: PENDING -> APPROVED -> ACTIVE -> RETURN_REQUESTED -> COMPLETED');

    // Test OVERDUE promotion when an ACTIVE request's endDate has passed
    const overdueSeed = await BorrowRequest.create({
      resource: createdResourceId,
      borrower: borrowerRes.data.user.id,
      owner: ownerRes.data.user.id,
      startDate: new Date(dateOffset(-4)),
      endDate: new Date(dateOffset(-1)),
      status: 'ACTIVE',
    });
    createdRequestIds.push(overdueSeed._id.toString());

    const actAfterOverdue = await api('/api/requests/mine', {
      token: borrowerToken,
    });
    assert.equal(actAfterOverdue.status, 200);
    const promoted = actAfterOverdue.data.myBorrowings.find(
      (r) => r.id === overdueSeed._id.toString(),
    );
    assert.equal(promoted.status, 'OVERDUE');

    // Borrower can still initiate return from OVERDUE
    const overdueReturn = await api(`/api/requests/${overdueSeed._id.toString()}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'request_return' },
    });
    assert.equal(overdueReturn.status, 200);
    assert.equal(overdueReturn.data.request.status, 'RETURN_REQUESTED');
    console.log('PASS: ACTIVE past endDate promoted to OVERDUE -> RETURN_REQUESTED');

    console.log('ALL BORROWING WORKFLOW TESTS PASSED');
  } finally {
    if (createdResourceId) {
      await BorrowRequest.deleteMany({ resource: createdResourceId });
      await mongoose.model('Resource').deleteOne({ _id: createdResourceId });
    }
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('WORKFLOW TEST FAILED:', err);
  process.exit(1);
});

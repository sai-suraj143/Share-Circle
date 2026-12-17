import 'dotenv/config';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { BorrowRequest } from '../src/models/BorrowRequest.js';
import { Notification } from '../src/models/Notification.js';
import { Resource } from '../src/models/Resource.js';
import {
  addUtcDays,
  runReminderCheck,
  startOfUtcDay,
} from '../src/services/reminderService.js';

function dateOffsetIso(days) {
  const today = startOfUtcDay(new Date());
  return addUtcDays(today, days).toISOString().slice(0, 10);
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

  let testResourceA = null;
  let testResourceB = null;

  try {
    // Sign in Owner (Aarav), Borrower (Priya), Third Student (Rohan)
    const ownerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'aarav.mehta22@paruluniversity.ac.in', password: 'demo1234' },
    });
    const ownerToken = ownerLogin.data.token;
    const ownerId = ownerLogin.data.user.id;

    const borrowerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'priya.nair23@paruluniversity.ac.in', password: 'demo1234' },
    });
    const borrowerToken = borrowerLogin.data.token;
    const borrowerId = borrowerLogin.data.user.id;

    const thirdLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'rohan.kulkarni22@paruluniversity.ac.in', password: 'demo1234' },
    });
    const thirdToken = thirdLogin.data.token;

    // Create test resource A
    const resA = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'QA Logic Probe Kit A',
        description: '8-channel digital logic probe kit for return & reminder testing.',
        category: 'Electronics',
        condition: 'Like New',
        imageUrl: '/images/arduino.svg',
        pickupLocation: 'PIET Lab 201',
        maxLoanDays: 10,
      },
    });
    assert.equal(resA.status, 201);
    testResourceA = resA.data.resource.id;

    // Create -> Approve -> Handover (ACTIVE, due in 3 days)
    const borrowA = await api('/api/requests', {
      method: 'POST',
      token: borrowerToken,
      body: {
        resourceId: testResourceA,
        startDate: dateOffsetIso(0),
        endDate: dateOffsetIso(3),
        note: 'Lab assignment',
      },
    });
    assert.equal(borrowA.status, 201);
    const reqAId = borrowA.data.request.id;

    assert.equal(
      (
        await api(`/api/requests/${reqAId}/status`, {
          method: 'PATCH',
          token: ownerToken,
          body: { action: 'approve' },
        })
      ).status,
      200,
    );
    assert.equal(
      (
        await api(`/api/requests/${reqAId}/status`, {
          method: 'PATCH',
          token: ownerToken,
          body: { action: 'handover' },
        })
      ).status,
      200,
    );

    // Scenario 3: Unauthorized user attempts to initiate return (owner & third user rejected 403)
    const ownerInit = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'request_return' },
    });
    assert.equal(ownerInit.status, 403);

    const thirdInit = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: thirdToken,
      body: { action: 'request_return' },
    });
    assert.equal(thirdInit.status, 403);
    console.log('PASS [3]: Unauthorized return initiation blocked (403)');

    // Scenario 1: Borrower initiates return successfully -> RETURN_REQUESTED + timestamp + owner notified
    const initReturn = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'request_return' },
    });
    assert.equal(initReturn.status, 200);
    assert.equal(initReturn.data.request.status, 'RETURN_REQUESTED');
    assert.ok(initReturn.data.request.returnInitiatedAt);

    const ownerNotifs1 = await api('/api/notifications', { token: ownerToken });
    const returnInitNotif = ownerNotifs1.data.notifications.find(
      (n) => n.relatedRequestId === reqAId && n.type === 'RETURN_INITIATED',
    );
    assert.ok(returnInitNotif, 'Owner must receive RETURN_INITIATED notification');
    console.log('PASS [1]: Borrower initiated return (RETURN_REQUESTED, returnInitiatedAt saved, owner notified)');

    // Scenario 5: Duplicate return initiation rejected (409)
    const dupInit = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'request_return' },
    });
    assert.equal(dupInit.status, 409);
    console.log('PASS [5]: Duplicate return initiation rejected (409)');

    // Scenario 4: Unauthorized user attempts to confirm return (borrower & third user rejected 403)
    const borrowerConfirm = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: borrowerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(borrowerConfirm.status, 403);

    const thirdConfirm = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: thirdToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(thirdConfirm.status, 403);
    console.log('PASS [4]: Unauthorized return confirmation blocked (403)');

    // Scenario 2 & 13a: Owner confirms return -> COMPLETED + returnConfirmedAt + borrower notified + resource available
    const confirmReturn = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(confirmReturn.status, 200);
    assert.equal(confirmReturn.data.request.status, 'COMPLETED');
    assert.ok(confirmReturn.data.request.returnConfirmedAt);
    assert.equal(confirmReturn.data.request.resource.status, 'available');

    const borrowerNotifs1 = await api('/api/notifications', { token: borrowerToken });
    const returnConfirmedNotif = borrowerNotifs1.data.notifications.find(
      (n) => n.relatedRequestId === reqAId && n.type === 'RETURN_CONFIRMED',
    );
    assert.ok(returnConfirmedNotif, 'Borrower must receive RETURN_CONFIRMED notification');
    console.log('PASS [2 & 13a]: Owner confirmed return (COMPLETED, returnConfirmedAt, borrower notified, resource available)');

    // Scenario 6: Duplicate return confirmation rejected (409)
    const dupConfirm = await api(`/api/requests/${reqAId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(dupConfirm.status, 409);
    console.log('PASS [6]: Duplicate return confirmation rejected (409)');

    // Scenario 13b: Resource availability recalculation when another current reservation blocks it
    const resB = await api('/api/resources', {
      method: 'POST',
      token: ownerToken,
      body: {
        title: 'QA Oscilloscope B',
        description: 'Dual-trace oscilloscope for availability recalculation verification.',
        category: 'Electronics',
        condition: 'Good',
        imageUrl: '/images/calculator.svg',
        pickupLocation: 'PIET Lab 202',
        maxLoanDays: 10,
      },
    });
    testResourceB = resB.data.resource.id;

    // Seed two non-overlapping bookings on Resource B:
    // Req 1: ACTIVE today..+1 -> RETURN_REQUESTED
    // Req 2: APPROVED overlapping today (started today..+2) -> blocks immediate availability
    const bReq1 = await BorrowRequest.create({
      resource: testResourceB,
      borrower: borrowerId,
      owner: ownerId,
      startDate: new Date(dateOffsetIso(0)),
      endDate: new Date(dateOffsetIso(1)),
      status: 'RETURN_REQUESTED',
      handoverAt: new Date(),
      returnInitiatedAt: new Date(),
    });
    await Resource.findByIdAndUpdate(testResourceB, { status: 'borrowed' });

    await BorrowRequest.create({
      resource: testResourceB,
      borrower: thirdLogin.data.user.id,
      owner: ownerId,
      startDate: new Date(dateOffsetIso(0)),
      endDate: new Date(dateOffsetIso(2)),
      status: 'APPROVED',
    });

    const confirmB = await api(`/api/requests/${bReq1._id.toString()}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { action: 'confirm_return' },
    });
    assert.equal(confirmB.status, 200);
    assert.equal(confirmB.data.request.resource.status, 'borrowed');
    console.log('PASS [13b]: Availability stayed borrowed while current-day APPROVED reservation blocks it');

    // Scenario 7, 8, 9, 10, 11: Reminder generation with controllable due dates
    const dueUtc = addUtcDays(startOfUtcDay(new Date()), 5);
    const activeReminderReq = await BorrowRequest.create({
      resource: testResourceA,
      borrower: borrowerId,
      owner: ownerId,
      startDate: addUtcDays(dueUtc, -3),
      endDate: dueUtc,
      status: 'ACTIVE',
      handoverAt: new Date(),
    });

    const cancelledReq = await BorrowRequest.create({
      resource: testResourceA,
      borrower: borrowerId,
      owner: ownerId,
      startDate: addUtcDays(dueUtc, -2),
      endDate: dueUtc,
      status: 'CANCELLED',
    });

    // Day before due date (24h before): UPCOMING_RETURN for borrower
    const upcomingRun = await runReminderCheck(addUtcDays(dueUtc, -1));
    assert.ok(upcomingRun.generatedCount >= 1);
    const upcomingList = await Notification.find({
      relatedRequest: activeReminderReq._id,
      type: 'UPCOMING_RETURN',
    });
    assert.equal(upcomingList.length, 1);
    assert.equal(upcomingList[0].recipient.toString(), borrowerId);

    // Scenario 10a: Re-running same check produces 0 duplicates
    await runReminderCheck(addUtcDays(dueUtc, -1));
    const upcomingAfterDup = await Notification.find({
      relatedRequest: activeReminderReq._id,
      type: 'UPCOMING_RETURN',
    });
    assert.equal(upcomingAfterDup.length, 1);
    console.log('PASS [7]: UPCOMING_RETURN generated 24h before due date (borrower)');

    // Due date: DUE_TODAY for borrower
    await runReminderCheck(dueUtc);
    const dueTodayList = await Notification.find({
      relatedRequest: activeReminderReq._id,
      type: 'DUE_TODAY',
    });
    assert.equal(dueTodayList.length, 1);
    assert.equal(dueTodayList[0].recipient.toString(), borrowerId);
    console.log('PASS [8]: DUE_TODAY generated on due date (borrower)');

    // Day after due date: OVERDUE for both borrower and owner + status promoted to OVERDUE
    await runReminderCheck(addUtcDays(dueUtc, 1));
    const overdueList = await Notification.find({
      relatedRequest: activeReminderReq._id,
      type: 'OVERDUE',
    });
    assert.equal(overdueList.length, 2);
    const overdueRecipients = overdueList.map((n) => n.recipient.toString()).sort();
    assert.deepEqual(overdueRecipients, [borrowerId, ownerId].sort());

    const reloadedActive = await BorrowRequest.findById(activeReminderReq._id);
    assert.equal(reloadedActive.status, 'OVERDUE');

    // Scenario 10b: Re-running overdue check creates zero duplicate reminders
    await runReminderCheck(addUtcDays(dueUtc, 2));
    const overdueAfterDup = await Notification.find({
      relatedRequest: activeReminderReq._id,
      type: 'OVERDUE',
    });
    assert.equal(overdueAfterDup.length, 2);
    console.log('PASS [9 & 10]: OVERDUE generated for borrower & owner, duplicates prevented');

    // Scenario 11: Completed and Cancelled transactions receive zero reminders
    const completedNotifs = await Notification.find({
      relatedRequest: reqAId,
      type: { $in: ['UPCOMING_RETURN', 'DUE_TODAY', 'OVERDUE'] },
    });
    assert.equal(completedNotifs.length, 0);
    const cancelledNotifs = await Notification.find({
      relatedRequest: cancelledReq._id,
    });
    assert.equal(cancelledNotifs.length, 0);
    console.log('PASS [11]: Completed and cancelled transactions receive no reminders');

    // Scenario 12: Mark notification as read & enforce ownership
    const beforeRead = await api('/api/notifications', { token: borrowerToken });
    const unreadNotif = beforeRead.data.notifications.find((n) => !n.isRead);
    assert.ok(unreadNotif);

    const otherUserRead = await api(`/api/notifications/${unreadNotif.id}/read`, {
      method: 'PATCH',
      token: thirdToken,
    });
    assert.equal(otherUserRead.status, 403);

    const markRead = await api(`/api/notifications/${unreadNotif.id}/read`, {
      method: 'PATCH',
      token: borrowerToken,
    });
    assert.equal(markRead.status, 200);
    assert.equal(markRead.data.notification.isRead, true);
    assert.equal(markRead.data.unreadCount, beforeRead.data.unreadCount - 1);
    console.log('PASS [12]: Notification marked read and unread count updated (other user blocked 403)');

    console.log('ALL 13 RETURN & REMINDER SCENARIOS PASSED');
  } finally {
    const resourceIds = [testResourceA, testResourceB].filter(Boolean);
    if (resourceIds.length > 0) {
      await Notification.deleteMany({ relatedResource: { $in: resourceIds } });
      await BorrowRequest.deleteMany({ resource: { $in: resourceIds } });
      await Resource.deleteMany({ _id: { $in: resourceIds } });
    }
    server.close();
    await mongoose.disconnect();
  }
}

runTests().catch((err) => {
  console.error('RETURN & REMINDER TESTS FAILED:', err);
  process.exit(1);
});

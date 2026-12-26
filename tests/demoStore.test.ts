import test from 'node:test';
import assert from 'node:assert/strict';
import { ADMIN_ACCOUNT_ID, ADMIN_EMAIL, type BoardMember, type ScoreEntry } from '../src/types';
import { isDemoMode, isFirebaseConfigured } from '../src/firebase';
import {
  getDemoAccounts,
  resetDemoData,
  switchDemoRole,
} from '../src/services/demoStore';
import {
  addBoardMember,
  deleteScoreEntry,
  logScoreEntry,
  subscribeToBoard,
  subscribeToCarryForwardAlerts,
  subscribeToEntries,
  subscribeToMembers,
  subscribeToMetrics,
  subscribeToPasswordResetRequests,
  subscribeToSharedBoards,
  subscribeToWorkspaceProfiles,
  updateScoreEntry,
} from '../src/services/boardService';

test('firebase enters demo mode safely when config is absent in Node', () => {
  assert.equal(isFirebaseConfigured, false);
  assert.equal(isDemoMode, true);
});

test('demoStore resetDemoData, getDemoAccounts, and switchDemoRole work correctly', () => {
  const ds = resetDemoData(99);
  assert.ok(Object.keys(ds.boards).includes('team-main'));

  const accounts = getDemoAccounts();
  assert.equal(accounts.length, 3);
  assert.deepEqual(
    accounts.map((a) => a.role).sort(),
    ['admin', 'recruiter', 'viewer']
  );

  const adminSession = switchDemoRole('admin');
  assert.equal(adminSession.accountId, ADMIN_ACCOUNT_ID);
  assert.equal(adminSession.email, ADMIN_EMAIL);

  const recruiterSession = switchDemoRole('recruiter');
  assert.equal(recruiterSession.accountId, 'acct-demo-recruiter');

  const viewerSession = switchDemoRole('viewer');
  assert.equal(viewerSession.accountId, 'acct-demo-viewer');
});

test('boardService routes subscriptions and CRUD to demoStore in demo mode', async () => {
  resetDemoData(123);

  let latestBoards = 0;
  const unsubBoards = subscribeToSharedBoards(
    (boards) => {
      latestBoards = boards.length;
    },
    (err) => {
      throw err;
    }
  );
  assert.equal(latestBoards, 2);
  unsubBoards();

  let boardName = '';
  const unsubBoard = subscribeToBoard(
    'team-main',
    (b) => {
      boardName = b?.name || '';
    },
    (err) => {
      throw err;
    }
  );
  assert.ok(boardName.length > 0);
  unsubBoard();

  let metricsCount = 0;
  const unsubMetrics = subscribeToMetrics(
    'team-main',
    (m) => {
      metricsCount = m.length;
    },
    (err) => {
      throw err;
    }
  );
  assert.equal(metricsCount, 7);
  unsubMetrics();

  let members: BoardMember[] = [];
  const unsubMembers = subscribeToMembers(
    'team-main',
    (m) => {
      members = m;
    },
    (err) => {
      throw err;
    }
  );
  assert.equal(members.length, 8);

  const added = await addBoardMember({
    boardId: 'team-main',
    name: 'Test Recruiter',
    role: 'Technical Sourcer',
    addedByAccountId: ADMIN_ACCOUNT_ID,
  });
  assert.equal(members.length, 9);
  assert.ok(members.some((m) => m.id === added.id));
  unsubMembers();

  let entries: ScoreEntry[] = [];
  const unsubEntries = subscribeToEntries(
    'team-main',
    (list) => {
      entries = list;
    },
    (err) => {
      throw err;
    }
  );
  const initialCount = entries.length;
  assert.ok(initialCount >= 180);

  await logScoreEntry({
    boardId: 'team-main',
    memberId: added.id,
    memberName: added.name,
    metricId: 'stage-interview-conducted',
    metricName: 'Interview Conducted',
    basePoints: 10,
    multiplier: 2,
    note: 'Demo TDD verification entry',
    submittedByAccountId: ADMIN_ACCOUNT_ID,
    submittedByName: 'RK HR Admin',
  });
  assert.equal(entries.length, initialCount + 1);
  const createdEntry = entries.find((e) => e.note === 'Demo TDD verification entry');
  assert.ok(createdEntry);
  assert.equal(createdEntry.totalPoints, 20);

  await updateScoreEntry({
    boardId: 'team-main',
    entryId: createdEntry.id,
    metricId: 'stage-offer-released',
    metricName: 'Offer Released',
    basePoints: 15,
    multiplier: 2,
    note: 'Demo TDD updated entry',
    editedByAccountId: ADMIN_ACCOUNT_ID,
  });
  const updatedEntry = entries.find((e) => e.id === createdEntry.id);
  assert.ok(updatedEntry);
  assert.equal(updatedEntry.totalPoints, 30);

  await deleteScoreEntry('team-main', createdEntry.id);
  assert.equal(entries.length, initialCount);
  unsubEntries();

  let resetCount = 0;
  const unsubResets = subscribeToPasswordResetRequests((reqs) => {
    resetCount = reqs.length;
  });
  assert.equal(resetCount, 1);
  unsubResets();

  let profileCount = 0;
  const unsubProfiles = subscribeToWorkspaceProfiles((profiles) => {
    profileCount = profiles.length;
  });
  assert.equal(profileCount, 8);
  unsubProfiles();

  let alertCount = 0;
  const unsubAlerts = subscribeToCarryForwardAlerts(
    'team-main',
    (alerts) => {
      alertCount = alerts.length;
    },
    (err) => {
      throw err;
    }
  );
  assert.ok(alertCount >= 2);
  unsubAlerts();
});

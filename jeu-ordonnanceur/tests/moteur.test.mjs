// Vérifie le moteur sur l'exemple classique du cours (résultats connus).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../js/moteur.js');
const S = require('../js/scenario.js');
const procs = S.parser('P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5').procs;
const attente = config => M.indicateurs(M.simuler(procs, config)).attenteMoy;

test('FCFS : attente moyenne 8,75', () => assert.equal(attente({ algo: 'FCFS' }), 8.75));
test('SJF : attente moyenne 7,75', () => assert.equal(attente({ algo: 'SJF', preemption: false }), 7.75));
test('SRTF : attente moyenne 6,5', () => assert.equal(attente({ algo: 'SJF', preemption: true }), 6.5));
test('un scénario mal écrit est signalé', () => assert.ok(S.parser('P1 zéro 3').erreurs.length > 0));

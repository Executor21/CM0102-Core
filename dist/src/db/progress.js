"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setTraceSink = exports.setProgressSink = void 0;
exports.trace = trace;
exports.progress = progress;
let sink = null;
const setProgressSink = (f) => { sink = f; };
exports.setProgressSink = setProgressSink;
let last = 0;
let traceSink = null;
const setTraceSink = (f) => { traceSink = f; };
exports.setTraceSink = setTraceSink;
/** a line for the program's log file (what a write is doing, with the time): to find where time goes on a user's PC */
function trace(msg) { if (traceSink)
    try {
        traceSink(msg);
    }
    catch { /* ignore */ } }
/** reports progress (throttled); `force` always reports */
function progress(stage, done, total, force = false) {
    if (!sink)
        return;
    const now = Date.now();
    if (!force && now - last < 120)
        return;
    last = now;
    sink({ stage, done, total });
}

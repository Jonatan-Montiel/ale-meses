(function (root, factory) {
    'use strict';

    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ChatParser = factory();
    }
}(typeof window === 'undefined' ? this : window, function () {
    'use strict';

    const HEADER = /^[\uFEFF\u200E\u200F]*(\[)?(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2}),?[\t \u00A0\u202F]+(\d{1,2}):(\d{2})(?::(\d{2}))?([\t \u00A0\u202F]*([ap])\.?[\t \u00A0\u202F]*m\.?)?(\][\t \u00A0\u202F]*|[\t \u00A0\u202F]+[-–][\t \u00A0\u202F]*)/i;
    const EDITED = '<Se editó este mensaje.>';
    const ATTACHMENT = ' (archivo adjunto)';
    let combiningMark;
    try {
        combiningMark = new RegExp('\\p{M}', 'gu');
    } catch (error) {
        combiningMark = /[\u0300-\u036f\u1ab0-\u1aff\u1dc0-\u1dff\u20d0-\u20ff\ufe20-\ufe2f]/g;
    }

    function cleanPrefix(text) {
        let offset = 0;
        while (text[offset] === '\u200e' || text[offset] === '\u200f' || text[offset] === '\ufeff') {
            offset++;
        }
        return text.slice(offset);
    }

    function matchHeader(line) {
        const match = HEADER.exec(line);
        return match && Boolean(match[1]) === (match[10][0] === ']') ? match : null;
    }

    function* linesOf(text) {
        let from = 0;
        while (from < text.length) {
            const end = text.indexOf('\n', from);
            yield text.slice(from, end === -1 ? text.length : end);
            if (end === -1) break;
            from = end + 1;
        }
    }

    // Produce un mensaje a la vez. Los valores nulos permiten ceder el hilo
    // aunque el archivo tenga muchas líneas sin encabezado.
    function* stream(text, limit = Infinity, maxLength = Infinity) {
        let monthFirst = false;
        let lineCount = 0;
        for (const line of linesOf(text)) {
            if (++lineCount % 512 === 0) yield null;
            const match = matchHeader(line);
            if (!match) continue;
            if (Number(match[2]) > 12) { monthFirst = false; break; }
            if (Number(match[3]) > 12) monthFirst = true;
        }
        const counts = new Map();
        let unassignedLines = 0, count = 0, truncated = false;
        let current = null;
        lineCount = 0;

        function finishMessage() {
            if (!current) return;
            const trimmed = current.text.trimEnd ? current.text.trimEnd() : current.text.trimRight();
            if (trimmed.endsWith(EDITED)) {
                current.edited = true;
                current.text = trimmed.slice(0, -EDITED.length).trimRight();
            }

            const body = current.text.trim();
            if (body === '<Multimedia omitido>') {
                current.kind = 'media';
                current.text = 'Multimedia omitido';
            } else if (body === 'Se eliminó este mensaje.' || body === 'Eliminaste este mensaje.') {
                current.kind = 'deleted';
                current.text = body;
            } else if (body.endsWith(ATTACHMENT)) {
                current.kind = 'attachment';
                current.text = body.slice(0, -ATTACHMENT.length);
            }
            if (current.text.length > maxLength) {
                current.text = current.text.slice(0, maxLength) + '…';
                truncated = true;
            }
            if (++count > limit) throw new Error('El chat supera el límite de ' +
                limit.toLocaleString('es-MX') + ' mensajes.');
            return current;
        }

        for (let line of linesOf(text)) {
            if (++lineCount % 512 === 0) yield null;
            if (line.endsWith('\r')) line = line.slice(0, -1);
            const match = matchHeader(line);
            if (match) {
                const day = Number(match[monthFirst ? 3 : 2]);
                const month = Number(match[monthFirst ? 2 : 3]);
                const year = Number(match[4]) + (match[4].length === 2 ? 2000 : 0);
                const originalHour = Number(match[5]);
                const minute = Number(match[6]);
                const second = Number(match[7] || 0);
                const period = match[9] && match[9].toLowerCase();
                const hour = period ? originalHour % 12 + (period === 'p' ? 12 : 0) : originalHour;
                const date = new Date(year < 100 ? 2000 : year, month - 1, day, hour, minute, second);
                if (year < 100) date.setFullYear(year);

                if (date.getDate() === day && date.getMonth() === month - 1 && date.getFullYear() === year &&
                        minute < 60 && second < 60 &&
                        (period ? originalHour >= 1 && originalHour <= 12 : originalHour < 24)) {
                    if (current) yield finishMessage();
                    const body = cleanPrefix(line.slice(match[0].length));
                    const colon = body.indexOf(':');
                    let sender = null;
                    let messageText = body;
                    const separator = body[colon + 1];
                    if (colon > 0 && (separator === ' ' || separator === '\t' ||
                            separator === '\u00a0' || separator === '\u202f' || separator === undefined)) {
                        sender = body.slice(0, colon).trim() || null;
                        if (sender) {
                            messageText = cleanPrefix(body.slice(colon + (separator ? 2 : 1)));
                            counts.set(sender, (counts.get(sender) || 0) + 1);
                        }
                    }

                    const dayKey = year * 10000 + month * 100 + day;
                    current = {
                        timestamp: date.getTime(),
                        dayKey: dayKey,
                        time: match[5] + ':' + match[6] + (match[7] ? ':' + match[7] : '') + (match[8] || ''),
                        sender: sender,
                        text: messageText,
                        kind: 'text',
                        edited: false
                    };
                    continue;
                }
            }

            if (!current) unassignedLines++;
            else if (current.text.length <= maxLength) {
                const rest = maxLength + 1 - current.text.length;
                const extra = cleanPrefix(line);
                current.text += '\n' + extra.slice(0, rest);
            } else truncated = true;
        }
        if (current) yield finishMessage();
        const participants = Array.from(counts, pair => ({ name: pair[0], count: pair[1] }));
        return { participants, unassignedLines, count, truncated };
    }

    function parse(text) {
        const messages = [], days = new Map();
        const source = stream(text);
        for (let step = source.next(); ; step = source.next()) {
            if (step.done) return { messages, participants: step.value.participants,
                unassignedLines: step.value.unassignedLines,
                dateIndex: Array.from(days, ([dayKey, index]) => ({ dayKey, index })) };
            if (!step.value) continue;
            if (!days.has(step.value.dayKey)) days.set(step.value.dayKey, messages.length);
            messages.push(step.value);
        }
    }

    function foldCharacter(character) {
        return character.toLowerCase().normalize('NFD').replace(combiningMark, '');
    }

    function normalize(text) {
        if (/^[\x00-\x7f]*$/.test(text)) return text.toLowerCase();
        let folded = '';
        for (const character of text) folded += foldCharacter(character);
        return folded;
    }

    function normalizeWithMap(text) {
        const starts = [];
        const ends = [];
        let folded = '';
        let offset = 0;
        for (const character of text) {
            const piece = foldCharacter(character);
            const end = offset + character.length;
            for (let i = 0; i < piece.length; i++) {
                starts.push(offset);
                ends.push(end);
            }
            if (!piece && ends.length) {
                // Include a combining mark already present in the original text.
                const start = starts[starts.length - 1];
                for (let i = ends.length - 1; i >= 0 && starts[i] === start; i--) ends[i] = end;
            }
            folded += piece;
            offset = end;
        }
        return { text: folded, starts: starts, ends: ends };
    }

    function findMatches(text, query, normalizedText, limit) {
        const needle = normalize(query);
        if (!needle) return [];
        const haystack = normalizedText === undefined ? normalize(text) : normalizedText;
        if (haystack.indexOf(needle) < 0) return [];
        const mapped = normalizeWithMap(text);
        const ranges = [];
        let position = 0;
        while ((limit === undefined || ranges.length < limit) &&
                (position = mapped.text.indexOf(needle, position)) !== -1) {
            ranges.push({
                start: mapped.starts[position],
                end: mapped.ends[position + needle.length - 1]
            });
            position += needle.length;
        }
        return ranges;
    }

    return { parse: parse, stream, normalize: normalize, normalizeWithMap: normalizeWithMap, findMatches: findMatches };
}));

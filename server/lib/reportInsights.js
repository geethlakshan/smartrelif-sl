const percent = (value) => `${Math.round(value * 100)}%`;

function ruleBased(report) {
  const { kpis, peakDay, peakDayShare, topGrade, idleTeachers } = report;
  const insights = [];
  if (peakDay) {
    insights.push({
      id: 'peak-day',
      title: `${peakDay} absence peak`,
      markdown: `${peakDay} accounted for **${percent(peakDayShare)}** of absence days. Review standby availability on that day.`,
    });
  }
  if (topGrade) {
    insights.push({
      id: 'grade-reserve',
      title: `Grade ${topGrade.grade} relief coverage`,
      markdown: `Grade ${topGrade.grade} accounted for **${percent(topGrade.share)}** of disrupted periods. Consider keeping a standby teacher with experience in this grade available.`,
    });
  }
  if (insights.length) {
    insights.push({
      id: 'equity',
      title: 'Weekly relief workload',
      markdown: `**${idleTeachers}** teachers had no relief duties in this period. **${kpis.overCap}** teachers went over the weekly limit. Check eligibility and available periods when redistributing duties.`,
    });
  }
  return { source: 'rules', insights };
}

async function getReportInsights(report) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || (!report.kpis.absenceDays && !report.kpis.reliefsAssigned && !report.kpis.pending)) {
    return ruleBased(report);
  }

  // Only fixed fields with aggregate counts, date labels, or numeric grade values
  // are sent. Teacher, class, and subject records stay in the app database.
  const summary = {
    from: report.from, to: report.to, totals: report.kpis,
    absencesByWeekday: report.weekday, topGrade: report.topGrade,
    workload: report.bands.map(({ id, count }) => ({ band: id, teachers: count })),
  };
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: [
            'You advise a Sri Lankan school principal on timetable planning.',
            'Summarize the strongest patterns in the aggregate attendance and relief data and suggest up to three practical timetable adjustments.',
            'Use plain text with short Markdown bullets. Treat low counts cautiously and do not infer the causes of absences.',
            JSON.stringify(summary),
          ].join('\n') }] }],
          generationConfig: { maxOutputTokens: 768, temperature: 0.3 },
        }),
      },
    );
    if (!response.ok) throw new Error(`Gemini HTTP ${response.status}`);
    const data = await response.json();
    const markdown = data.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought && typeof part.text === 'string')
      .map((part) => part.text).join('\n').trim();
    if (!markdown) throw new Error('Gemini returned an empty insight.');
    return { source: 'gemini', insights: [{ id: 'gemini', title: 'Timetable recommendations', markdown }] };
  } catch (error) {
    console.warn('Using rule-based report insights:', error.message);
    return ruleBased(report);
  }
}

module.exports = { getReportInsights };

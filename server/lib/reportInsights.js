const { GoogleGenAI } = require('@google/genai');
const { anonymizeReport } = require('./reportAnonymizer');

const REPORT_INSTRUCTIONS = [
  'You help a Sri Lankan school principal plan teacher relief for the eight-period timetable.',
  'The input is an anonymized JSON summary. Base each finding on the supplied figures.',
  'Identify the strongest attendance, relief coverage, or workload pattern. Coverage and grade share are fractions from 0 to 1.',
  'Treat small counts as limited evidence. Discuss patterns at the school or grade level and keep causes of absences out of the analysis.',
  'Respond in concise English Markdown with a short finding and up to three practical timetable or relief staffing recommendations.',
].join('\n');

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

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  try {
    const client = new GoogleGenAI({ apiKey: key, httpOptions: { timeout: 10000 } });
    const response = await client.models.generateContent({
      model,
      contents: JSON.stringify(anonymizeReport(report)),
      config: {
        systemInstruction: REPORT_INSTRUCTIONS,
        maxOutputTokens: 768,
        temperature: 0.3,
      },
    });
    const markdown = response.text?.trim();
    if (!markdown) throw new Error('Gemini returned an empty insight.');
    return { source: 'gemini', insights: [{ id: 'gemini', title: 'Timetable recommendations', markdown }] };
  } catch {
    console.warn('Gemini report insights unavailable. Using rule-based suggestions.');
    return ruleBased(report);
  }
}

module.exports = { getReportInsights };

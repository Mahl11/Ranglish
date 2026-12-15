/**
 * Built-in academic sample articles so learners can try "Bedah Artikel" immediately
 * across both citation styles: bracketed numeric [1] and APA (Author, Year).
 */

export const SAMPLE_ARTICLES = [
  {
    id: 'sample_retrieval_reading',
    title: 'Active Retrieval Practice and Structural Mapping in Academic Reading',
    levelTag: 'Pendidikan & Kognitif • Sitasi Angka [1]',
    summaryId: 'Membahas mengapa memetakan struktur paragraf + mengerjakan kuis setelah membaca jauh lebih efektif daripada membaca ulang pasif.',
    text: `Active Retrieval Practice and Structural Mapping in Academic Reading

Abstract
University students frequently struggle to extract central claims from dense English academic articles, relying on passive rereading rather than active comprehension. This classroom study investigated whether combining top-to-bottom structural mapping with immediate post-reading retrieval quizzes improves comprehension of scholarly texts among 84 undergraduate learners. Over six weeks, the experimental group segmented each paper into Abstract, Methods, Findings, and References before completing five targeted quiz questions, while the control group reread articles twice. Results showed a 31% higher accuracy on main-idea and citation-tracking items in the experimental group. These findings suggest that guided structural breakdown paired with contextual testing builds durable academic reading fluency.

1. Introduction
Reading scholarly literature in a second language requires readers to distinguish overarching thesis statements from localized empirical evidence [1]. Many learners read word-by-word from the first line without identifying how each section advances the author's central argument. Prior cognitive research demonstrates that passive rereading creates an illusion of competence while yielding weak long-term recall [2]. Therefore, instructional tools need to guide learners sequentially from the Abstract down to the References.

2. Method
Eighty-four second-year university students enrolled in an English for Academic Purposes course participated in a six-week quasi-experiment. All participants read two peer-reviewed papers per week under equal 45-minute study sessions. The intervention group used a three-step worksheet: summarizing the Abstract gap, highlighting topic sentences per section, and matching in-text bracketed citations to the bottom bibliography [3]. Both groups completed an unannounced comprehension exam in Week 7 measuring main idea detection, pronoun reference, and inference.

3. Results and Discussion
The intervention group outperformed the control group across every comprehension sub-skill (mean score 82.4% vs. 62.9%, p < .001). Notably, the largest improvement occurred on reference-tracking questions, where students traced how citations in the Results section supported statistical comparisons [2, 3]. Echoing earlier retrieval-practice experiments, forcing learners to test themselves immediately after reading reinforced mental schemas of how academic arguments are built [4]. However, learners with smaller baseline vocabularies still benefited from instant clickable word definitions while dissecting dense methods paragraphs.

4. Conclusion
Combining explicit section mapping with active post-reading quizzes transforms academic reading from passive decoding into structured inquiry. Digital reading companions should preserve full top-to-bottom visibility from Abstract to References and offer immediate vocabulary lookup alongside targeted comprehension checks [4].

References
[1] Grabe, W., & Stoller, F. L. (2020). Teaching and Researching Reading (3rd ed.). Routledge.
[2] Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. Psychological Science, 17(3), 249-255.
[3] Snow, C. E. (2018). Simple and not-so-simple views of reading. Remedial and Special Education, 39(5), 313-316.
[4] Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students' learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4-58.`,
  },
  {
    id: 'sample_ai_writing_feedback',
    title: 'Calibrating AI Feedback to Support Second-Language Academic Argumentation',
    levelTag: 'Teknologi Bahasa • Sitasi APA (Author, Year)',
    summaryId: 'Membahas bagaimana umpan balik AI yang fokus pada argumen dan kejelasan ide membantu mahasiswa menulis akademik tanpa ketergantungan total.',
    text: `Calibrating AI Feedback to Support Second-Language Academic Argumentation

Abstract
Automated writing assistants have expanded access to instant language feedback, yet uncalibrated tools often rewrite student essays instead of strengthening independent critical thinking. This paper examines a scaffolded feedback protocol designed for non-native English researchers drafting literature reviews. Across 120 annotated drafts, restricting AI prompts to structural diagnostics—such as thesis clarity, topic-sentence alignment, and citation integration—helped writers revise coherence significantly better than direct sentence rewriting. Findings highlight the importance of transparent feedback boundaries that keep human authors responsible for scholarly reasoning.

1. Introduction
Integrating generative language tools into higher education creates both pedagogical promise and risk (Warschauer et al., 2023). On one hand, multilingual scholars face steep linguistic barriers when summarizing complex research traditions in English. On the other hand, relying on automated text generation can erode writers' ownership over claims and evidence (Hyland, 2022). Understanding which feedback layers foster genuine skill transfer remains urgent for digital learning design.

2. Analytical Framework and Method
We analyzed 120 literature review drafts written by master's students across Southeast Asian universities. Drafts were evaluated before and after two revision cycles using an analytic rubric covering claim precision, paragraph unity, and source synthesis (Swales & Feak, 2012). Condition A received full rewrite suggestions, whereas Condition B received structured prompts highlighting missing topic sentences and unclear author citations without supplying finished prose.

3. Findings
Writers in Condition B produced 27% more cohesive transitions between cited studies and their own research gaps (Lee & Chen, 2024). Instead of passively accepting polished phrasing, participants noticed where a citation like (Hyland, 2022) lacked an explicit evaluative link to the next paragraph. Conversely, Condition A drafts appeared smoother on the surface but showed minimal improvement in subsequent unassisted writing tasks (Warschauer et al., 2023).

4. Conclusion
Effective academic language tools should act as analytical mirrors rather than ghostwriters. By spotlighting main ideas, supporting evidence, and citation roles step by step, learners internalize scholarly discourse conventions that endure beyond a single assignment.

References
Hyland, K. (2022). Teaching and Researching Writing (4th ed.). Routledge.
Lee, S., & Chen, M. (2024). Diagnostic scaffolding in AI-assisted EAP revision. Journal of Second Language Writing, 63, 101-115.
Swales, J. M., & Feak, C. B. (2012). Academic Writing for Graduate Students (3rd ed.). University of Michigan Press.
Warschauer, M., Tseng, W., Yim, S., Webster, T., Jacob, S., Du, Q., & Tate, T. (2023). The affordances and contradictions of AI-generated text for writers of English as a second or foreign language. Journal of Second Language Writing, 62, 101-118.`,
  },
];

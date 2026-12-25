# Milestone 3 — AI Intelligence, Analytics, and Validation

**Project:** CivicSense AI — AI-Powered Civic Issue Reporting and Intelligence Platform  
**Research area:** Dombivli and Kalyan-Dombivli  
**Platform:** Responsive web application  
**Status:** Implementation, automated validation, and local bulk-analysis/persistence checks completed; attach genuine screenshots before submission.

## 1. Milestone summary

Milestone 3 extends the civic complaint workflow with AI-assisted analysis and an administrator analytics view. Administrators can analyse individual complaints or process all complaints that do not yet have a saved analysis. Results are persisted and can be viewed again later. AI outputs are decision-support signals and require human review before operational action.

## 2. Work delivered

### Complaint location capture and map
- Citizens can optionally select a complaint location on the map.
- Latitude and longitude are stored with the complaint when supplied.
- The admin map plots complaints with saved coordinates.
- Older complaints without coordinates are not assigned invented locations.

### AI complaint analysis
- Predicts a civic category using keyword-assisted rules, with the existing TF-IDF and Logistic Regression model as a fallback.
- Calculates a priority score and priority level from complaint content.
- Detects possible duplicates using text similarity and, when location data is available, proximity and category.
- Produces a concise complaint summary.
- Saves analysis so administrators can retrieve it after refreshing the dashboard.

### Duplicate detection behavior
- Strong text similarity is considered independently of coordinates.
- The location-assisted path considers same-category reports within 75 metres when text similarity is at least 0.25.
- Reports without coordinates can still be compared by text.
- A possible duplicate is a suggestion for human review, not an automatic rejection.

### Admin analytics and bulk analysis
- Analytics include complaint totals, active and resolved counts, resolution rate, unanalyzed complaints, top category, and category/status/priority/duplicate breakdowns.
- Administrators can trigger analysis for all complaints that do not already have a saved analysis.
- Repeated bulk runs skip complaints that have already been analysed.

## 3. Validation evidence

### Automated checks
GitHub Actions for PR #11 completed successfully:
- Backend tests: passed.
- Frontend build: passed.

The new regression tests cover:
1. A citizen is denied access to the admin-only bulk analysis endpoint.
2. An administrator can analyse pending complaints and retrieve a persisted result.
3. A second bulk run skips previously analysed complaints and reports zero newly analysed items.

Earlier feature changes also added tests for coordinate validation/persistence, AI classification categories, and location-aware duplicate detection. See the repository test suite and merged pull requests for the full history.

### Manual checks reported during development
- Complaint CS-0008, “Pothole near Dombivli East,” was saved with coordinates 19.216034, 73.098939; the admin map displayed one mapped complaint.
- Before bulk analysis, the admin dashboard showed eight total complaints, three analysed, and five awaiting analysis.
- The administrator ran **Analyse 5 pending**. The application reported: “AI analysis completed for 5 pending complaint(s).”
- After processing, the dashboard showed eight analysed and zero awaiting analysis. The possible-duplicate count changed from one to three; high priority remained two. The priority distribution after analysis was two high, zero medium, and six low.
- After a browser refresh, the dashboard still showed eight analysed and zero awaiting analysis, confirming that the results persisted across refresh. These are point-in-time observations from the local test dataset, not fixed expected totals.

### Final local evidence to capture before submission
Add genuine screenshots from the running application:
- [ ] Citizen complaint form showing the location picker.
- [ ] Admin complaint map showing saved complaint pins.
- [ ] Individual AI analysis result showing category, confidence, priority, duplicate signal, and summary.
- [ ] AI Insights dashboard showing current analytics.
- [ ] Bulk analysis result notice after clicking **Analyse pending**.
- [ ] Dashboard after refresh showing saved analyses and updated counts.
- [ ] Admin Operations page showing the published test road-closure alert.
- [ ] Citizen workspace showing the active road-closure alert and suggested route.
- [ ] Citizen workspace after reopening, showing that the active alert has disappeared.

Attach the actual screenshots captured from the local application; this report does not embed or fabricate screenshot evidence.

Do not create synthetic screenshots or claim a manual test was completed unless it was actually run.

### Road-closure alert lifecycle — local manual verification (25 December 2026)

The road-closure workflow introduced in PR #16 was exercised locally using the municipal demo-admin account and the test citizen account.

- The administrator published a test alert for **Manpada Road**, affected area **Manpada, Dombivli East**, reason **Road repair and resurfacing work**.
- The admin Operations page confirmed the success message, **“Road closure alert published for all citizens,”** and displayed the alert under **Active public alerts (1)**.
- The citizen Overview displayed the active-road-closures banner with the road name, affected area, reason, and suggested alternative route. The citizen navigation displayed **Road alerts (1)**.
- The administrator then used **Mark road reopened**. On returning to the citizen workspace, the active-closure banner was no longer displayed and the Road alerts navigation no longer showed an active-alert count.
- This verifies the publish → citizen visibility → reopen → citizen removal lifecycle in the local application.

The alert was a deliberately entered test notice. Its road-work details and suggested route were not independently verified as a real municipal closure or validated navigation advice. The feature is an administrator-published notice system; it is not a live traffic feed or automatic route planner.

## 4. What happened when tested

Automated CI completed successfully for the frontend production build and backend test suite on PR #11. Regression tests verify authorization, persisted analysis, and idempotent bulk processing.

The project was also manually exercised locally on 25 December 2026. A geolocated pothole complaint appeared on the admin map. The bulk-analysis workflow processed five pending complaints, and the refreshed dashboard continued to show all eight complaints analysed.

**Local bulk-analysis test record:**
- Date: 25 December 2026
- Pending complaints before: 5
- Number analysed in this run: 5
- Remaining pending after run: 0
- Refresh/persistence check: passed; dashboard remained at 8 analysed and 0 pending after refresh.
- Second manual bulk run: not separately performed. Automated regression tests cover the repeated-run behavior and verify that saved analyses are skipped.
- Issues observed: none reported during this test.

## 5. Learning and next steps

- Combining text similarity with geographic proximity can make duplicate suggestions more relevant for location-based civic reports.
- Persisting analysis results avoids repeatedly processing the same complaints and lets staff revisit earlier results.
- Authorization and idempotency need explicit tests for administrative batch operations.
- AI confidence and priority scores should be treated as indicators, not guarantees.

Suggested next steps:
1. Evaluate classification quality against a larger, reviewed set of local civic complaints.
2. Review false-positive and false-negative duplicate suggestions with municipal staff.
3. Add model-quality metrics and an audit trail for administrator decisions.
4. Validate accessibility, mobile responsiveness, and deployment behavior with real users and consented data.

## 6. AI-use disclosure

AI assistance was used during development to help design and implement parts of the application, generate and refine code, suggest tests, and prepare technical documentation. The project developer reviewed and integrated changes and used automated tests and application checks to validate the work. AI-generated classifications, priorities, duplicate suggestions, and summaries are assistive outputs and require human review.

## 7. Links

- Repository: https://github.com/esakki-2008/ai-powered-civic-platform
- Milestone 3 branch: https://github.com/esakki-2008/ai-powered-civic-platform/tree/milestone-3-ai-analytics
- PR #11 — bulk-analysis regression tests: https://github.com/esakki-2008/ai-powered-civic-platform/pull/11

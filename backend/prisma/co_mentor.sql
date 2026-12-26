-- Mỗi nhóm có thể có mentor thứ hai
ALTER TABLE teams ADD COLUMN co_mentorship_id VARCHAR(36) NULL,
  ADD CONSTRAINT teams_co_mentorship_id_fkey FOREIGN KEY (co_mentorship_id) REFERENCES mentorship(id) ON DELETE SET NULL ON UPDATE CASCADE;

-- Điểm mentor là trung bình các mentor đã chấm, không cộng dồn
CREATE OR REPLACE VIEW view_candidate_scores AS
SELECT c.id AS candidate_id, c.student_code, u.full_name,
  x.mentor_score, x.total_judges, x.avg_present_score,
  x.mentor_score + x.avg_present_score AS final_score
FROM candidates c
JOIN users u ON u.candidate_id = c.id
JOIN (
  SELECT cc.id,
    COALESCE(SUM(CASE WHEN s.role = 'MENTOR' THEN s.score END) / NULLIF(COUNT(DISTINCT CASE WHEN s.role = 'MENTOR' THEN s.mentor_id END), 0), 0) AS mentor_score,
    COUNT(DISTINCT CASE WHEN s.role = 'JUDGE' THEN s.mentor_id END) AS total_judges,
    COALESCE(SUM(CASE WHEN s.role = 'JUDGE' THEN s.score END) / NULLIF(COUNT(DISTINCT CASE WHEN s.role = 'JUDGE' THEN s.mentor_id END), 0), 0) AS avg_present_score
  FROM candidates cc LEFT JOIN scores s ON s.candidate_id = cc.id
  GROUP BY cc.id
) x ON x.id = c.id;

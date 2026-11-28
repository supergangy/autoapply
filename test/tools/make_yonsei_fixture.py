# -*- coding: utf-8 -*-
"""연세대 직원채용 지원서(staff.yonsei.ac.kr/apply/form.asp) 모의 화면 생성기.
2026-11-24 로그인 후 읽은 실제 구조(값 제거)를 그대로 옮김. 실행: python test/tools/make_yonsei_fixture.py"""
import pathlib


def opts(pairs, ph):
    return f'<option value="">{ph}</option>' + ''.join(f'<option value="{v}">{t}</option>' for v, t in pairs)


def years(hi, lo):
    return [(str(y), str(y)) for y in range(hi, lo - 1, -1)]


MONTHS = [(f'{m:02d}', f'{m:02d}') for m in range(1, 13)]


def ym(prefix, label, hi, lo=1970):
    return (f'<span class="ym"><select name="{prefix}_y" aria-label="{label} 년">{opts(years(hi, lo), "년")}</select>'
            f'<select name="{prefix}_m" aria-label="{label} 월">{opts(MONTHS, "월")}</select></span>')


START_T = [('Entrance', '입학'), ('Transfer', '편입')]
END_T = [('Graduate', '졸업'), ('Graduate-to-be', '졸업예정'), ('Completion', '수료'), ('Dropout', '중퇴'), ('Attendance', '재학'), ('Absence', '휴학')]
DEG = [('Bachelor_Degree', '학사'), ('Associate_Degree', '전문학사')]
SCALE = [('4.0', '4.0'), ('4.3', '4.3'), ('4.5', '4.5')]
DN = [('Day', '주간'), ('Night', '야간')]


def edu_row(slot, label, major, degree):
    p = f'edu_{slot}_'
    th = label + (f'<br><select name="{p}degree" aria-label="{label} 학위">{opts(DEG, "학위")}</select>' if degree else '')
    cells = [
        f'<td><select name="{p}start_type" aria-label="{label} 입학 구분">{opts(START_T, "선택")}</select>{ym(p + "start", label + " 입학", 2027)}</td>',
        f'<td><select name="{p}end_type" aria-label="{label} 졸업 구분">{opts(END_T, "선택")}</select>{ym(p + "end", label + " 졸업", 2032)}</td>',
        f'<td><input type="text" name="{p}school" maxlength="40" aria-label="{label} 학교명"></td>',
        f'<td><input type="text" name="{p}location" maxlength="25" aria-label="{label} 소재지"></td>',
    ]
    if major:
        cells += [f'<td><input type="text" name="{p}major" maxlength="50" aria-label="{label} 전공"></td>',
                  f'<td><div class="ym"><input type="text" name="{p}gpa" maxlength="4" inputmode="decimal" data-decimal="" style="width:60px" aria-label="{label} 평점평균"> / '
                  f'<select name="{p}gpa_scale" aria-label="{label} 평점 만점">{opts(SCALE, "만점")}</select></div></td>']
    else:
        cells += ['<td class="muted" style="text-align:center">-</td>', '<td class="muted" style="text-align:center">-</td>']
    cells.append(f'<td><select name="{p}day_night" aria-label="{label} 주간/야간">{opts(DN, "선택")}</select></td>')
    return f'<tr><th>{th}</th>{"".join(cells)}</tr>'


def career_row(n):
    p = f'career_{n}_'
    lb = f'경력 {n}'
    cur = ('<input type="checkbox" name="career_1_current" value="1" aria-label="경력 1 재직 중 (근무 종료 2026년 12월 자동 입력)" data-current-end="202612">' if n == 1 else '')
    return ('<tr>'
            f'<td><input type="text" name="{p}company" maxlength="25" aria-label="{lb} 기관"></td>'
            f'<td><input type="text" name="{p}dept" maxlength="25" aria-label="{lb} 부서"></td>'
            f'<td><input type="text" name="{p}title" maxlength="25" aria-label="{lb} 직위"></td>'
            f'<td>{ym(p + "start", lb + " 근무 시작", 2026)}</td><td>{ym(p + "end", lb + " 근무 종료", 2026)}</td>'
            f'<td><select name="{p}type" aria-label="{lb} 정규직 여부">{opts([("Regular", "정규직"), ("Non-regular", "비정규직")], "선택")}</select></td>'
            f'<td><input type="text" name="{p}duty" maxlength="25" aria-label="{lb} 담당 업무"></td>'
            f'<td style="text-align:center">{cur}</td></tr>')


ENG_TESTS = [('토익', '토익'), ('토플(iBT)', '토플(iBT)'), ('텝스', 'New TEPS'), ('토익스피킹', '토익스피킹'), ('오픽', '오픽'), ('IELTS', 'IELTS')]


def lang_block(n, head, label, first_select, ylo):
    p = f'lang_{n}_'

    def test_row(t):
        if t == 1 and first_select:
            name = f'<select name="{p}t1_name" aria-label="{label} 시험 1 시험명">{opts(ENG_TESTS, "시험 선택")}</select>'
        else:
            name = f'<input type="text" name="{p}t{t}_name" maxlength="25" placeholder="시험명 {t}" aria-label="{label} 시험 {t} 시험명">'
        return (f'<td>{name}</td><td><input type="text" name="{p}t{t}_score" maxlength="25" aria-label="{label} 시험 {t} 점수"></td>'
                f'<td><span class="ym"><select name="{p}t{t}_y" aria-label="{label} 시험 {t} 취득 년">{opts(years(2026, ylo), "년")}</select>'
                f'<select name="{p}t{t}_m" aria-label="{label} 시험 {t} 취득 월">{opts(MONTHS, "월")}</select></span></td>')
    lvl = f'<td rowspan="2"><select name="{p}level" aria-label="{label} 수준">{opts([("상", "상"), ("중", "중"), ("하", "하")], "선택")}</select></td>'
    return f'<tr><th rowspan="2">{head}</th>{lvl}{test_row(1)}</tr><tr>{test_row(2)}</tr>'


def radios(name, pairs):
    return ''.join(f'<label class="choice"><input type="radio" name="{name}" value="{v}"> {t}</label>' for v, t in pairs)


ESSAYS = [
    (136, 200, '본인이 보유하고 있는 주요 역량 3가지, 향후 개발하고 싶은 역량 3가지를 각각 우선순위 순으로 개조식으로 작성해주세요. [200자 내외]'),
    (137, 500, '타인과 함께 협업하여 수행한 활동경험(업무, 프로젝트, 학업, 공모전 또는 대외활동 등)과 본인의 역할을 개조식으로 작성해주세요. (결과의 성공‧실패와 상관없이 작성해주세요.) [500자 내외]'),
    (138, 200, '연세대학교에 입사하게 된다면 수행해보고 싶은 직무(업무) 혹은 근무해보고 싶은 부서와 그 이유를 개조식으로 작성해주세요. [200자 내외]'),
    (139, 200, '생성형 AI 관련하여 학습해 본 경험 또는 활용해 본 경험에 대해 개조식으로 작성해주세요. (생성형 AI와 관련된 경험은 간단한 경험도 좋습니다.) [200자 내외]'),
    (140, 800, '자기 자신에 대해 자유롭게 소개해주세요. [800자 내외]'),
]


def essay(i, no, mx, q):
    return (f'<div class="essay-item"><div class="essay-question" id="essay_q_{i}"><span class="essay-no">{no}.</span><span class="essay-text">{q}</span><span class="req">(필수)</span></div>'
            f'<textarea class="essay-input" name="essay_{i}" aria-labelledby="essay_q_{i}" rows="5" maxlength="{mx}" data-essay-counter="essay_count_{i}" data-required="1"></textarea>'
            f'<div class="essay-count"> 현재 <span id="essay_count_{i}">0</span>자 / 최대 {mx}자 </div></div>')


def fg(label, ctl, for_id=None, wide=False):
    lab = f'<label class="fg-label" for="{for_id}">{label}</label>' if for_id else f'<div class="fg-label">{label}</div>'
    return f'{lab}<div class="fg-control{" fg-wide" if wide else ""}">{ctl}</div>'


def build():
    lic = ''.join(fg(f'자격증 {n}', f'<input type="text" name="license_{n}" maxlength="70" id="f_license_{n}">', f'f_license_{n}', True) for n in range(1, 6))
    lang3 = '<input type="text" name="lang_3_name" maxlength="25" placeholder="기타 외국어명" aria-label="기타 외국어명">'
    body = f'''
<div class="card"><div class="section-title" id="lbl_posting">지원구분 <span class="req">*필수</span></div><div class="choice-group" role="radiogroup" aria-labelledby="lbl_posting">
<label class="choice"><input type="radio" name="posting_id" value="42" data-essay-set="common" data-require-english="1"> 8급 행정(일반)</label>
<label class="choice"><input type="radio" name="posting_id" value="46" data-essay-set="common" data-require-english="1"> 8급 행정(기록물관리)</label>
<label class="choice"><input type="radio" name="posting_id" value="43" data-essay-set="common"> 8급 전문(전산)</label></div></div>

<div class="card"><div class="section-title">인적사항 <span class="req">*필수</span></div><div class="form-grid">
<label class="fg-label" for="f_name">성명</label><div class="fg-control"><input type="text" id="f_name" readonly value="김인증"></div>
<label class="fg-label" for="f_email">이메일</label><div class="fg-control"><input type="text" id="f_email" readonly value="test@example.com"></div>
<div class="fg-label" id="lbl_gender">성별</div><div class="fg-control"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_gender">{radios("gender", [("남", "남"), ("여", "여")])}</div></div>
<label class="fg-label" for="f_birth">생년월일</label><div class="fg-control"><input type="text" name="birth" id="f_birth" aria-describedby="f_birth_help" inputmode="numeric" maxlength="8" data-digits="" placeholder="YYYYMMDD" class="input-md"><div class="help" id="f_birth_help">숫자 8자리 (예: 19841205)</div></div>
<div class="fg-label" id="lbl_nationality">국적</div><div class="fg-control"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_nationality">{radios("nationality_type", [("KOR", "대한민국"), ("OTHER", "다른 국가")])}</div><input type="text" name="nationality_other" id="nationalityOther" maxlength="50" placeholder="국적 입력" aria-label="다른 국가 국적" disabled style="display:none"></div>
<label class="fg-label" for="f_mobile_mid">휴대전화</label><div class="fg-control"><div class="inline mobile-input"><span>010</span> - <input type="text" name="mobile_mid" id="f_mobile_mid" inputmode="numeric" maxlength="4" data-digits="" aria-label="휴대전화 가운데 4자리"> - <input type="text" name="mobile_last" inputmode="numeric" maxlength="4" data-digits="" aria-label="휴대전화 마지막 4자리"></div></div>
<label class="fg-label" for="addressInput">현거주지 주소</label><div class="fg-control fg-wide"><div class="inline"><input type="text" name="address" id="addressInput" maxlength="200" class="grow address-readonly" readonly placeholder="[주소 검색]을 눌러 도로명주소를 찾아 입력해 주세요" aria-describedby="addressHelp"><button type="button" class="btn btn-sm" id="addressSearchBtn">주소 검색</button></div><div class="help" id="addressHelp">주소는 직접 입력할 수 없습니다. 검색 창에서 주소를 고른 뒤 상세주소(동·호수)까지 입력하면 자동으로 채워집니다.</div></div>
<label class="fg-label" for="f_photo">증명사진 <span class="req">*</span></label><div class="fg-control fg-wide"><div class="upload-box"><span class="upload-text"><strong id="photoFileName">파일을 선택하여 업로드하세요.</strong><small>JPG 파일 (최대 1024KB)</small></span><label class="upload-btn" for="f_photo">파일 선택</label><input type="file" name="photo" id="f_photo" class="upload-input" accept=".jpg,.jpeg,image/jpeg" data-max-bytes="1048576" data-file-label="photoFileName"><input type="hidden" id="hasPhoto" value=""></div></div>
</div></div>

<div class="card"><div class="section-title">학력사항</div><div class="notice-text help">한 칸이라도 입력한 학력은 모두 입력해야 제출할 수 있습니다. 평점평균은 소수 둘째 자리까지 입력해 주세요.</div>
<div class="table-wrap"><table class="resume-table"><tbody><tr><th>구분</th><th>입학/편입</th><th>졸업 구분</th><th>학교명</th><th>소재지</th><th>전공</th><th>평점평균</th><th>주/야</th></tr>
{edu_row("HIGH", "고등학교", False, False)}{edu_row("UNIV1", "대학교 1", True, True)}{edu_row("UNIV2", "대학교 2", True, True)}{edu_row("MASTER", "대학원(석사)", True, False)}{edu_row("DOCTOR", "대학원(박사)", True, False)}
</tbody></table></div></div>

<div class="card"><div class="section-title">경력사항</div><div class="notice-text help">최근 경력부터 역순으로 입력해 주세요.<br>현재 재직 중이면 첫 줄의 "재직 중"에 체크해 주세요. 근무 종료 년월이 <strong>2026년 12월</strong>로 자동 입력됩니다.</div>
<div class="table-wrap"><table class="resume-table"><tbody><tr><th>기관</th><th>부서</th><th>직위</th><th>근무 시작</th><th>근무 종료</th><th>정규직 여부</th><th>담당 업무</th><th>재직 중</th></tr>
{"".join(career_row(n) for n in range(1, 7))}
</tbody></table></div></div>

<div class="card"><div class="section-title">외국어</div><div class="notice-text notice-emphasis">※ 영어 성적 제출 관련 유의사항: 공인어학성적(영어)은 <strong>2025년 3월 이후 응시한 성적만 인정</strong>하며, 8급 행정(일반) 및 행정(기록물관리) 지원자는 지원시점에 기취득한 영어 성적이 있어야 지원 가능합니다.</div>
<div class="table-wrap"><table class="resume-table" data-lang-from="202503" data-lang-other-from="202301" data-lang-to="202611"><tbody><tr><th>언어</th><th>수준</th><th>시험명</th><th>점수/급</th><th>취득년월</th></tr>
{lang_block(1, " 영어 ", "영어", True, 2025)}{lang_block(2, " 중국어 ", "중국어", False, 2023)}{lang_block(3, lang3, "기타 외국어", False, 2023)}
</tbody></table></div></div>

<div class="card"><div class="section-title">보훈 · 장애 · 병역</div><div class="form-grid">
<div class="fg-label" id="lbl_bohun">보훈대상</div><div class="fg-control"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_bohun">{radios("bohun_yn", [("Y", "예"), ("N", "아니오")])}</div><input type="text" name="bohun_no" maxlength="25" placeholder="보훈번호/가점비율(%)" aria-label="보훈번호 또는 가점비율" disabled style="display:none"></div>
<div class="fg-label" id="lbl_disabled">장애인</div><div class="fg-control"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_disabled">{radios("disabled_yn", [("Y", "예"), ("N", "아니오")])}</div><input type="text" name="disabled_no" maxlength="25" placeholder="장애인번호" aria-label="장애인번호" disabled style="display:none"></div>
<div class="fg-label">병역</div><div class="fg-control"><select name="military_status" aria-label="병역 구분">{opts([("필", "필"), ("면제", "면제"), ("미필", "미필")], "선택")}</select></div>
<label class="fg-label" for="f_rank">계급</label><div class="fg-control"><input type="text" name="military_rank" maxlength="25" id="f_rank"></div>
<div class="fg-label">복무기간</div><div class="fg-control fg-wide"><div class="inline"><input type="date" name="military_start" aria-label="복무 시작일"><span>~</span><input type="date" name="military_end" aria-label="복무 종료일"></div><div class="help">병역 "필"인 경우에만 입력합니다. 면제·미필이면 입력할 수 없습니다.</div></div>
</div></div>

<div class="card"><div class="section-title">공인자격증 · 기타</div><div class="notice-text help">자격증 명칭 / 발행기관 / 취득년월일 순서로 입력해 주세요. (예: 정보처리기사 / 한국산업인력공단 / 2026년5월20일)</div><div class="form-grid">
{lic}
{fg("기타특기사항", '<input type="text" name="etc_note" maxlength="500" id="f_etc_note">', "f_etc_note", True)}
</div></div>

<div class="card"><div class="section-title">자기소개서</div><div class="notice-text help">다음의 자기소개서 각 항목에 대하여 자신의 경험을 근거로 작성해 주십시오.</div><div class="essay-set" data-essay-set="common">
{"".join(essay(i, n + 1, mx, q) for n, (i, mx, q) in enumerate(ESSAYS))}
</div></div>

<div class="card"><div class="section-title">종교상황</div><div class="form-grid">
<div class="fg-label" id="lbl_religion">종교 <span class="req">*</span></div><div class="fg-control fg-wide"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_religion">{radios("religion", [(x, x) for x in ["개신교", "천주교", "불교", "없음", "기타"]])}</div><input type="text" name="religion_etc" maxlength="25" placeholder="기타 종교명" aria-label="기타 종교명" disabled style="display:none"></div>
<div class="fg-note">아래 항목은 해당자인 경우에만 입력해 주세요. 불교·없음을 선택하면 교회·신급·출석횟수는 입력하지 않고, 봉사활동은 개신교·천주교인 경우에만 입력합니다.</div>
{fg("출석교회", '<input type="text" name="church" maxlength="100" id="f_church">', "f_church")}
{fg("교파", '<input type="text" name="church_sect" maxlength="100" id="f_church_sect">', "f_church_sect")}
{fg("교회 주소", '<input type="text" name="church_address" maxlength="100" id="f_church_address">', "f_church_address")}
{fg("교회 전화번호", '<input type="text" name="church_tel" maxlength="15" id="f_church_tel" inputmode="numeric" data-digits="" placeholder="숫자만 (예: 0212345678)">', "f_church_tel")}
{fg("담임목사(신부) 성명", '<input type="text" name="clergy_name" maxlength="100" id="f_clergy">', "f_clergy", True)}
<div class="fg-label" id="lbl_faith">신급</div><div class="fg-control fg-wide" role="radiogroup" aria-labelledby="lbl_faith">
<div class="choice-row" data-faith-for="개신교"><span class="choice-caption">개신교</span><div class="choice-group">{radios("faith_level", [("1", "원입"), ("2", "학습"), ("3", "세례"), ("4", "집사"), ("5", "권사"), ("6", "장로")])}</div></div>
<div class="choice-row" data-faith-for="천주교"><span class="choice-caption">천주교</span><div class="choice-group">{radios("faith_level", [("7", "예비신자"), ("8", "세례"), ("9", "견진")])}</div></div></div>
<div class="fg-label" id="lbl_attendance">출석횟수</div><div class="fg-control fg-wide"><div class="choice-group" role="radiogroup" aria-labelledby="lbl_attendance">{radios("attendance", [("1", "주 1회 이상"), ("2", "월 2회 이상"), ("3", "분기 2회 이상"), ("0", "기타")])}</div><input type="text" name="attendance_etc" maxlength="25" placeholder="기타 출석횟수" aria-label="기타 출석횟수" disabled style="display:none"></div>
<div class="fg-label" id="lbl_volunteer">봉사활동</div><div class="fg-control fg-wide"><div class="choice-group" role="group" aria-labelledby="lbl_volunteer"><label class="choice"><input type="checkbox" name="sunday_school" value="Y"> 주일학교 교사</label><label class="choice"><input type="checkbox" name="choir" value="Y"> 성가대</label></div><input type="text" name="volunteer_etc" maxlength="50" placeholder="기타 봉사활동" aria-label="기타 봉사활동"></div>
<label class="fg-label" for="f_opinion">종교관 <span class="req">*</span></label><div class="fg-control fg-wide fg-stack"><div class="notice-text help">종교관은 종교와 관계없이 반드시 작성해 주십시오.</div><textarea name="religion_opinion" id="f_opinion" rows="6" maxlength="350" data-essay-counter="opinionCount"></textarea><div class="essay-count">현재 <span id="opinionCount">0</span>자 / 최대 350자</div></div>
</div></div>
<div class="sticky-actions"><button type="button" class="btn">지원하지 않고 나가기</button>
<button type="submit" class="btn" data-action="draft" data-label="임시저장">임시저장</button>
<button type="submit" class="btn btn-primary" data-action="submit" data-label="최종 제출">최종 제출</button></div>
'''
    return body


SCRIPT = r'''
// 실제 사이트 js/resume_form.js의 조건부 칸 동작만 옮김 (종교·국적·보훈·장애·병역 칸 잠금, 첫 경력 '재직 중')
(function () {
  var form = document.getElementById('resumeForm');
  function field(n) { return form.querySelector('[name="' + n + '"]'); }
  function value(n) { var el = field(n); if (!el || el.disabled) return ''; if (el.type === 'radio') { var c = form.querySelector('input[name="' + n + '"]:checked'); return c ? c.value : ''; } return el.value.trim(); }
  function toggle(r, on, t) { var el = field(t); var v = value(r) === on; el.disabled = !v; el.style.display = v ? '' : 'none'; }
  function apply() {
    var rel = value('religion'), noChurch = rel === '불교' || rel === '없음';
    ['church', 'church_sect', 'church_address', 'church_tel', 'clergy_name'].forEach(function (n) { field(n).disabled = noChurch; });
    var noVol = rel !== '' && rel !== '개신교' && rel !== '천주교';
    ['sunday_school', 'choir', 'volunteer_etc'].forEach(function (n) { var el = field(n); el.disabled = noVol; if (noVol && el.type === 'checkbox') el.checked = false; });
    form.querySelectorAll('input[name="attendance"]').forEach(function (a) { a.disabled = noChurch; if (noChurch) a.checked = false; });
    form.querySelectorAll('[data-faith-for]').forEach(function (row) { var on = rel === '' || rel === row.getAttribute('data-faith-for'); row.querySelectorAll('input').forEach(function (r) { r.disabled = !on; if (!on) r.checked = false; }); });
    toggle('nationality_type', 'OTHER', 'nationality_other'); toggle('bohun_yn', 'Y', 'bohun_no'); toggle('disabled_yn', 'Y', 'disabled_no');
    toggle('religion', '기타', 'religion_etc'); toggle('attendance', '0', 'attendance_etc');
    var ms = value('military_status'), locked = ms === '면제' || ms === '미필';
    ['military_start', 'military_end', 'military_rank'].forEach(function (n) { field(n).disabled = locked; });
  }
  form.addEventListener('change', apply);
  var cur = field('career_1_current');
  cur.addEventListener('change', function () { if (cur.checked) { field('career_1_end_y').value = '2026'; field('career_1_end_m').value = '12'; } });
  window.jusoCallBack = function (a) { document.getElementById('addressInput').value = String(a).substring(0, 200); };
  form.addEventListener('submit', function (e) { e.preventDefault(); window.__submitted = (window.__submitted || 0) + 1; });
  apply();
})();
'''

HEAD = '''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="autoapply-adapter" content="yonsei">
<title>지원서 작성 - 연세대학교 정규직원 채용</title>
<style>
  body { font: 14px sans-serif; margin: 20px; max-width: 1100px; }
  .card { border: 1px solid #ddd; padding: 12px; margin-bottom: 12px; }
  .section-title { font-weight: 700; margin-bottom: 8px; }
  .form-grid { display: grid; grid-template-columns: 140px 1fr; gap: 6px 10px; align-items: center; }
  .fg-note { grid-column: 1 / -1; font-size: 12px; color: #666; }
  .resume-table { border-collapse: collapse; }
  .resume-table th, .resume-table td { border: 1px solid #ccc; padding: 3px; }
  textarea { width: 100%; }
</style>
</head>
<body>
<!-- 연세대 직원채용 지원서 모의 화면. 생성: test/tools/make_yonsei_fixture.py (직접 고치지 말 것) -->
<form method="post" action="/apply/save.asp" enctype="multipart/form-data" id="resumeForm" novalidate>
<input type="hidden" name="csrf_token" value="x"><input type="hidden" name="action" id="resumeAction" value="draft">
'''

if __name__ == '__main__':
    html = HEAD + build() + '</form>\n<script>' + SCRIPT + '</script>\n</body>\n</html>\n'
    out = pathlib.Path(__file__).resolve().parents[1] / 'fixtures' / 'yonsei-staff.html'
    out.write_text(html, encoding='utf-8')
    print(out, len(html))

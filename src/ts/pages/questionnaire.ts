/**
 * 偏好问卷页：数据采集、正则校验、画像构建
 */
import $ from 'jquery'
import { TAGS, PLAYS } from '../mockData'
import { validateQuestionnaire, buildProfile, type QuestionnaireInput } from '../profile'
import { storage } from '../storage'
import { currentUser } from '../auth'

export function initQuestionnaire(): void {
  // 已登录用户自动带入称呼
  const user = currentUser()
  if (user && !$('#q-name').val()) {
    $('#q-name').val(user.username)
  }

  // 渲染标签选择卡片
  $('#tag-options').html(
    TAGS.map(
      (tag) => `<label class="col-auto">
        <input type="checkbox" class="btn-check tag-check" name="tag" id="tag-${tag.id}" value="${tag.id}" autocomplete="off" />
        <label class="btn btn-outline-primary tag-label" for="tag-${tag.id}">
          <i class="bi ${tag.icon} me-1"></i>${tag.name}
        </label>
      </label>`,
    ).join(''),
  )

  // 渲染热门玩法选择（与偏好标签独立，用 info 色区分）
  $('#play-options').html(
    PLAYS.map(
      (play) => `<label class="col-auto" title="${play.desc}">
        <input type="checkbox" class="btn-check play-check" name="play" id="play-${play.id}" value="${play.id}" autocomplete="off" />
        <label class="btn btn-outline-info tag-label" for="play-${play.id}">
          <i class="bi ${play.icon} me-1"></i>${play.name}
        </label>
      </label>`,
    ).join(''),
  )

  // 表单提交
  $('#questionnaire-form').on('submit', function (e) {
    e.preventDefault()
    const selected = $('.tag-check:checked')
      .map(function () {
        return $(this).val() as string
      })
      .get()

    const selectedPlays = $('.play-check:checked')
      .map(function () {
        return $(this).val() as string
      })
      .get()

    const input: QuestionnaireInput = {
      name: String($('#q-name').val() ?? ''),
      days: String($('#q-days').val() ?? ''),
      budget: String($('#q-budget').val() ?? ''),
      pace: String($('input[name="pace"]:checked').val() ?? 'normal') as QuestionnaireInput['pace'],
      companion: String($('#q-companion').val() ?? ''),
      preferences: selected,
      plays: selectedPlays,
    }

    const result = validateQuestionnaire(input)
    $('.field-error').text('')
    $('#form-alert').addClass('d-none')

    if (!result.ok) {
      Object.entries(result.errors).forEach(([field, msg]) => {
        $(`#err-${field}`).text(msg)
      })
      $('#form-alert').removeClass('d-none').text('请检查标红的输入项后再提交。')
      $('#questionnaire-form').addClass('was-validated')
      return
    }

    const profile = buildProfile(input)
    storage.addProfile(profile)
    $('#form-alert').removeClass('d-none').addClass('alert-success').text('画像已生成，正在为你规划路线…')

    // 动画反馈后跳转
    $('#submit-btn').prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>生成中')
    setTimeout(() => {
      window.location.href = '../routes/index.html'
    }, 700)
  })

  // 实时清除错误提示
  $('#questionnaire-form input, #questionnaire-form select').on('input change', function () {
    const id = $(this).attr('id')
    if (id) $(`#err-${id.replace(/^q-/, '')}`).text('')
  })
}

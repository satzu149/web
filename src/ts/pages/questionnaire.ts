/**
 * 偏好问卷页：数据采集、正则校验、画像构建
 */
import $ from 'jquery'
import { TAGS } from '../mockData'
import { validateQuestionnaire, buildProfile, type QuestionnaireInput } from '../profile'
import { storage } from '../storage'

export function initQuestionnaire(): void {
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

  // 表单提交
  $('#questionnaire-form').on('submit', function (e) {
    e.preventDefault()
    const selected = $('.tag-check:checked')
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

/**
 * 首页模块：数据概览与快捷入口
 */
import $ from 'jquery'
import { storage } from '../storage'
import { getTagRanking, getLatestProfile } from '../profile'
import { TAGS } from '../mockData'

export function initHome(): void {
  const spots = storage.getSpots()
  const profiles = storage.getProfiles()
  const routes = storage.getRoutes()
  const favorites = storage.getFavorites()

  $('#stat-spots').text(spots.length)
  $('#stat-profiles').text(profiles.length)
  $('#stat-routes').text(routes.length)
  $('#stat-favorites').text(favorites.length)

  // 渲染最新画像标签
  const profile = getLatestProfile(profiles)
  const $tags = $('#home-profile-tags')
  if (profile) {
    const ranking = getTagRanking(profile)
    $tags.html(
      ranking
        .map((tag) => `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 me-2 mb-2">
          <i class="bi ${tag.icon} me-1"></i>${tag.name} <span class="opacity-75">×${tag.weight}</span></span>`)
        .join(''),
    )
    $('#home-profile-summary').text(
      `${profile.name}，计划 ${profile.days} 天行程，预算 ¥${profile.budget}，偏好 ${ranking.length} 类标签。`,
    )
    $('#home-profile-empty').addClass('d-none')
    $('#home-profile-box').removeClass('d-none')
  } else {
    $('#home-profile-empty').removeClass('d-none')
    $('#home-profile-box').addClass('d-none')
  }

  // 标签体系一览
  $('#home-tag-cloud').html(
    TAGS.map(
      (tag) => `<span class="badge bg-light text-secondary border rounded-pill px-3 py-2 me-2 mb-2">
        <i class="bi ${tag.icon} me-1"></i>${tag.name}</span>`,
    ).join(''),
  )

  // 页面加载时卡片依次淡入（jQuery 动画效果）
  $('.home-card').css('opacity', 0).each(function (index) {
    $(this)
      .delay(index * 80)
      .animate({ opacity: 1 }, 320)
  })
}

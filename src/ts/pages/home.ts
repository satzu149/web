/**
 * 首页模块：数据概览、我的画像、热门玩法入口
 */
import $ from 'jquery'
import { storage } from '../storage'
import { getTagRanking, getLatestProfile, getPlayRanking } from '../profile'
import { PLAYS } from '../mockData'

export function initHome(): void {
  const spots = storage.getSpots()
  const profiles = storage.getProfiles()
  const routes = storage.getRoutes()
  const favorites = storage.getFavorites()

  $('#stat-spots').text(spots.length)
  $('#stat-profiles').text(profiles.length)
  $('#stat-routes').text(routes.length)
  $('#stat-favorites').text(favorites.length)

  // 渲染最新画像
  const profile = getLatestProfile(profiles)
  if (profile) {
    const ranking = getTagRanking(profile)
    const plays = getPlayRanking(profile)
    $('#home-profile-tags').html(
      ranking
        .map(
          (tag) => `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 me-2 mb-2">
            <i class="bi ${tag.icon} me-1"></i>${tag.name} <span class="opacity-75">×${tag.weight}</span></span>`,
        )
        .join(''),
    )
    $('#home-profile-plays').html(
      plays.length
        ? plays
            .map(
              (play) => `<span class="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2 me-2 mb-2">
                <i class="bi ${play.icon} me-1"></i>${play.name}</span>`,
            )
            .join('')
        : '<span class="text-muted small">还没选玩法，去问卷里勾几个会更准。</span>',
    )
    $('#home-profile-summary').text(`${profile.name}，计划 ${profile.days} 天，预算 ¥${profile.budget}。`)
    $('#home-profile-empty').addClass('d-none')
    $('#home-profile-box').removeClass('d-none')
  } else {
    $('#home-profile-empty').removeClass('d-none')
    $('#home-profile-box').addClass('d-none')
  }

  // 热门玩法：按覆盖景点数排序，点进去直达景点页按玩法筛选
  const ranked = PLAYS.map((play) => ({
    ...play,
    count: spots.filter((s) => s.plays?.includes(play.id)).length,
  }))
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count)

  $('#home-plays').html(
    ranked
      .map(
        (play) => `<a class="play-chip" href="/pages/spots/index.html?play=${play.id}" title="${play.desc}">
          <i class="bi ${play.icon}"></i><span>${play.name}</span><span class="play-chip-count">${play.count}</span>
        </a>`,
      )
      .join(''),
  )

  // 卡片依次淡入（jQuery 动画效果）
  $('.home-card').css('opacity', 0).each(function (index) {
    $(this)
      .delay(index * 80)
      .animate({ opacity: 1 }, 320)
  })
}

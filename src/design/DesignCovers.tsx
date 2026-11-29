const covers = [
  [
    { file: 'sandor_03_offline_1920x1080.jpg', width: 1920, height: 1080 },
    { file: 'sandor_02_banner_1920x480.jpg', width: 1920, height: 480 },
    { file: 'sandor_04_thumbnail_1280x720.jpg', width: 1280, height: 720 },
  ],
  [
    { file: 'brand_vector.jpg', width: 1200, height: 1200 },
    { file: 'sandor_01_avatar_800x800.jpg', width: 800, height: 800 },
    { file: 'brand_orbit.jpg', width: 900, height: 900 },
  ],
  [
    { file: 'gravity.jpg', width: 1280, height: 720 },
    { file: 'loop.jpg', width: 1280, height: 720 },
    { file: 'typingmind.jpg', width: 1280, height: 720 },
  ],
]

export default function DesignCovers() {
  return (
    <div className="design-covers" aria-hidden="true">
      {covers.map(group => (
        <div key={group[0].file} className="design-cover design-reveal">
          {group.map(({ file, width, height }) => (
            <img key={file} src={import.meta.env.BASE_URL + 'design/' + file} alt="" width={width} height={height} loading="lazy" decoding="async" />
          ))}
        </div>
      ))}
    </div>
  )
}

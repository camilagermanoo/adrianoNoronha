import type { CSSProperties } from 'react'
import type { Picture } from 'vite-imagetools'
import { Link, Navigate, useParams } from 'react-router'
import { whatsAppLink } from '../data/navigation'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { tourRedirects } from '../data/tours'
import { useTours } from '../data/tours/context'
import { useLanguage } from '../i18n/context'
import { htmlLang } from '../i18n/locales'
import type { Tour, TourOption } from '../types'
import { cx } from '../utils/classNames'
import { formatCurrency } from '../utils/format'
import { sectionPath } from '../utils/routes'
import { Button } from '../components/Button/Button'
import { Icon } from '../components/Icon/Icon'
import { PhotoGallery } from '../components/PhotoGallery/PhotoGallery'
import { ResponsiveImage } from '../components/ResponsiveImage/ResponsiveImage'
import { TourCard } from '../components/Tours/TourCard'
import styles from './TourPage.module.css'

const RELATED_LIMIT = 3

function relatedTours(tour: Tour, tours: Tour[]) {
  const sameCategory = tours.filter(
    (item) => item.id !== tour.id && item.category === tour.category,
  )
  const others = tours.filter((item) => item.id !== tour.id && item.category !== tour.category)
  return [...sameCategory, ...others].slice(0, RELATED_LIMIT)
}

function TourOptionRow({
  tour,
  option,
  reversed,
}: {
  tour: Tour
  option: TourOption
  reversed: boolean
}) {
  const { t, l, locale } = useLanguage()
  const tourTitle = l(tour.title)
  const optionTitle = l(option.title)
  const isStandalone = tour.optionStyle === 'standalone'
  const isNamed = tour.optionStyle === 'named'
  const isSingle = tour.options?.length === 1
  const heading = isSingle || isStandalone || isNamed ? optionTitle : `${tourTitle} ${optionTitle}`
  const unitLabel = (unit = option.priceUnit) =>
    unit === 'total'
      ? t.tourPage.total
      : unit === 'perDay'
        ? t.tourPage.perDay
        : t.tourPage.perPerson
  const message = isSingle
    ? t.tours.bookMessage(tourTitle)
    : isNamed
      ? t.tours.bookMessage(optionTitle)
      : isStandalone
        ? t.tourPage.detailsMessage(tourTitle, optionTitle)
        : t.tourPage.optionMessage(tourTitle, optionTitle)
  const ctaLabel =
    isSingle || isNamed
      ? t.tourPage.bookTour
      : isStandalone
        ? t.tourPage.askDetails
        : t.tourPage.bookOption(optionTitle)

  return (
    <article
      className={cx(
        styles.option,
        reversed && styles.optionReversed,
        option.photos.length === 0 && styles.optionTextOnly,
      )}
      data-reveal
    >
      <PhotoGallery
        photos={option.photos}
        alt={(index) => t.tourPage.photoAlt(heading, index)}
        thumbnailLabel={(index) => t.tourPage.showPhoto(index)}
        orientation={isStandalone ? 'landscape' : 'portrait'}
        fullPhotos={option.fullPhotos}
      />

      <div className={styles.optionBody}>
        {option.tags && option.tags.length > 0 && (
          <div className={styles.optionTags}>
            {option.tags.map((tag) => (
              <span key={l(tag)} className={styles.optionTag}>
                {l(tag)}
              </span>
            ))}
          </div>
        )}
        <h3 className={styles.optionTitle}>{heading}</h3>
        <p className={styles.optionSummary}>{l(option.summary)}</p>

        {option.facts.length > 0 && (
          <dl className={styles.facts}>
            {option.facts.map((fact) => (
              <div key={l(fact.label)} className={fact.level && styles[fact.level]}>
                <dt>
                  <Icon name={fact.icon} size={16} />
                  {l(fact.label)}
                </dt>
                <dd>{l(fact.value)}</dd>
              </div>
            ))}
          </dl>
        )}

        {option.includes && (
          <ul className={styles.includes}>
            {l(option.includes).map((item) => (
              <li key={item}>
                <Icon name="check" size={16} />
                {item}
              </li>
            ))}
          </ul>
        )}

        {option.notes && (
          <div className={styles.optionNotes}>
            {option.notes.map((note) => (
              <div key={l(note.title)} className={styles.optionNote}>
                <h4>
                  <Icon name={note.icon} size={16} />
                  {l(note.title)}
                </h4>
                <ul>
                  {l(note.items).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {option.prices && (
          <table className={styles.prices}>
            <tbody>
              {option.prices.map((price) => (
                <tr key={l(price.label)}>
                  <th scope="row">{l(price.label)}</th>
                  <td>
                    <strong>{formatCurrency(price.amount, htmlLang[locale])}</strong>{' '}
                    {unitLabel(price.unit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {option.priceNote && <p className={styles.priceNote}>{l(option.priceNote)}</p>}

        {isSingle && tour.warning && (
          <p className={styles.notice}>
            <Icon name="alert" size={18} />
            {l(tour.warning.short)}
          </p>
        )}

        <Button
          href={whatsAppLink(message)}
          target="_blank"
          rel="noreferrer"
          variant="whatsapp"
          className={styles.optionCta}
        >
          <Icon name="whatsapp" size={20} />
          {ctaLabel}
        </Button>
      </div>
    </article>
  )
}

function galleryItemStyle(photo: Picture) {
  const ratio = photo.img.h / photo.img.w
  return {
    '--span': Math.round((389 * ratio + 16) / 8),
    '--span-mobile': Math.round((165 * ratio + 12) / 8),
  } as CSSProperties
}

export function TourPage() {
  const { tourId } = useParams()
  const { t, l } = useLanguage()
  const tours = useTours()
  const tour = tours.find((item) => item.id === tourId)
  const title = tour ? l(tour.title) : ''

  useDocumentTitle(tour ? t.tourPage.pageTitle(title) : t.meta.title)

  if (!tour) {
    const redirect = tourId && tourRedirects[tourId]
    return <Navigate to={redirect ? `/passeios/${redirect}` : sectionPath('passeios')} replace />
  }

  const bookLink = whatsAppLink(t.tours.bookMessage(title))
  const photos = tour.gallery ?? []

  return (
    <article className={styles.page}>
      <section className={styles.hero}>
        <div className={`container ${styles.heroGrid}`}>
          <div className={styles.heroContent}>
            <nav aria-label={t.tourPage.breadcrumbAria}>
              <ol className={styles.breadcrumb}>
                <li>
                  <Link to="/">{t.tourPage.home}</Link>
                </li>
                <li>
                  <Link to={sectionPath('passeios')}>{t.tourPage.tours}</Link>
                </li>
                <li aria-current="page">{title}</li>
              </ol>
            </nav>

            <div className={styles.tags}>
              <span className={styles.category}>{t.tours.categories[tour.category]}</span>
              {tour.badge && <span className={styles.badge}>{l(tour.badge)}</span>}
              {tour.exclusive && <span className={styles.exclusive}>{l(tour.exclusive)}</span>}
            </div>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.summary}>{l(tour.summary)}</p>

            <ul className={styles.details}>
              {l(tour.details).map((detail) => (
                <li key={detail}>
                  <Icon name="check" size={14} />
                  {detail}
                </li>
              ))}
            </ul>

            <div className={styles.actions}>
              {tour.options ? (
                <Button to={{ hash: 'modalidades' }}>
                  {tour.options.length === 1
                    ? t.tourPage.seeInfo
                    : tour.optionStyle === 'standalone'
                      ? t.tourPage.seeChoices
                      : t.tourPage.seeOptions}
                </Button>
              ) : (
                <Button href={bookLink} target="_blank" rel="noreferrer" variant="whatsapp">
                  <Icon name="whatsapp" size={20} />
                  {t.tourPage.bookTour}
                </Button>
              )}
              <Button to={sectionPath('passeios')} variant="outline">
                {t.tourPage.backToTours}
              </Button>
            </div>
          </div>

          <ResponsiveImage
            picture={tour.heroImage ?? tour.image}
            sizes="(max-width: 900px) 100vw, 560px"
            alt={title}
            fetchPriority="high"
            className={styles.heroImage}
            style={{ objectPosition: tour.heroImagePosition }}
          />
        </div>
      </section>

      <section className={`container ${styles.section}`}>
        <h2 className={styles.heading}>{t.tourPage.about}</h2>
        <p className={styles.description}>{l(tour.description)}</p>

        <div className={styles.notes}>
          {tour.requiresParkCard && (
            <p className={styles.notice}>
              <Icon name="shield" size={18} />
              {t.tours.parkCardFull}
            </p>
          )}
          <p className={styles.timeZone}>
            <Icon name="clock" size={18} />
            <strong>{t.tours.timeZone}</strong>
          </p>
          <p className={styles.payment}>
            <Icon name="check" size={18} />
            <span>
              <strong>{t.tourPage.payment}:</strong> {t.tourPage.paymentMethods}
            </span>
          </p>
          {tour.warning && (
            <div className={styles.warning} role="note">
              <Icon name="alert" size={26} />
              <div>
                <strong>{l(tour.warning.title)}</strong>
                <p>{l(tour.warning.text)}</p>
                {tour.bookingUrl && (
                  <a
                    href={tour.bookingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.bookingLink}
                  >
                    <Icon name="calendar" size={16} />
                    {t.tourPage.parkBooking}
                    <Icon name="arrowRight" size={16} />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {tour.highlights && (
        <section className={`container ${styles.section}`}>
          <h2 className={styles.heading}>{t.tourPage.highlights}</h2>
          <ul className={styles.highlights}>
            {tour.highlights.map((highlight) => (
              <li key={l(highlight.title)} className={styles.highlight} data-reveal>
                <span className={styles.highlightIcon}>
                  <Icon name={highlight.icon} size={26} />
                </span>
                <h3>{l(highlight.title)}</h3>
                <p>{l(highlight.text)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tour.options && (
        <section id="modalidades" className={`container ${styles.section}`}>
          <h2 className={styles.heading}>
            {tour.options.length === 1
              ? t.tourPage.infoAndPrices
              : tour.optionStyle === 'standalone'
                ? t.tourPage.choices
                : t.tourPage.options}
          </h2>
          <div className={styles.options}>
            {tour.options.map((option, index) => (
              <TourOptionRow
                key={option.id}
                tour={tour}
                option={option}
                reversed={index % 2 === 1}
              />
            ))}
          </div>
        </section>
      )}

      {tour.policies && (
        <section className={`container ${styles.section}`}>
          <h2 className={styles.heading}>{t.tourPage.policies}</h2>
          <ul className={styles.policies}>
            {tour.policies.map((policy) => (
              <li key={l(policy.title)} className={styles.policy} data-reveal>
                <h3>
                  <Icon name={policy.icon} size={20} />
                  {l(policy.title)}
                </h3>
                <ul>
                  {l(policy.items).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      )}

      {photos.length > 0 && (
        <section className={`container ${styles.section}`}>
          <h2 className={styles.heading}>{t.tourPage.gallery}</h2>
          <ul className={styles.gallery}>
            {photos.map((photo, index) => (
              <li key={photo.img.src} data-reveal style={galleryItemStyle(photo)}>
                <ResponsiveImage
                  picture={photo}
                  sizes="(max-width: 760px) 50vw, 400px"
                  alt={t.tourPage.photoAlt(title, index + 1)}
                  loading="lazy"
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="container">
        <div className={styles.cta} data-reveal>
          <div>
            <h2>{t.tourPage.ctaTitle}</h2>
            <p>{t.tourPage.ctaText}</p>
          </div>
          <Button href={bookLink} target="_blank" rel="noreferrer" variant="whatsapp">
            <Icon name="whatsapp" size={20} />
            {t.tourPage.bookTour}
          </Button>
        </div>
      </section>

      <section className={`container ${styles.section}`}>
        <h2 className={styles.heading}>{t.tourPage.related}</h2>
        <div className={styles.related}>
          {relatedTours(tour, tours).map((item, index) => (
            <TourCard key={item.id} tour={item} index={index} />
          ))}
        </div>
      </section>
    </article>
  )
}

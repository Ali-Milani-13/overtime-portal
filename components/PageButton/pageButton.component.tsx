
import Link from 'next/link'
type props={
    link:string,
    title:string
}

const PageButton = ({link, title}:props) => {
  return (
    <div>
       <Link
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-primary  hover:text-secondary dark:hover:bg-[#ccc]"
            href={`/${link}`}
            rel="noopener noreferrer"
          >
            {title}
          </Link>
    </div>
  )
}

export default PageButton

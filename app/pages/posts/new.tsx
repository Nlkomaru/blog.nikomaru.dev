import { PostEditor } from "~/components/post-editor";
import type { Props } from "./new.server";

export default function NewPostPage(props: Props) {
	return <PostEditor {...props} />;
}

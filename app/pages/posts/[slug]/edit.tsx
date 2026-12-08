import { PostEditor } from "~/components/post-editor";
import type { Props } from "./edit.server";

export default function EditPostPage(props: Props) {
	return <PostEditor key={props.post.uuid} {...props} />;
}
